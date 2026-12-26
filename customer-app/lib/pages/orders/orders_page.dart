import 'package:flutter/material.dart';
import 'package:green_bells_shared/green_bells_shared.dart';
import 'package:provider/provider.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import '../../state/customer_state.dart';

class CustomerOrdersScreen extends StatefulWidget {
  const CustomerOrdersScreen({super.key});

  @override
  State<CustomerOrdersScreen> createState() => _CustomerOrdersScreenState();
}

class _CustomerOrdersScreenState extends State<CustomerOrdersScreen> {
  final Razorpay _razorpay = Razorpay();
  List<Map<String, dynamic>> _orders = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, (_) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Payment submitted! Waiting for server webhook confirmation…')),
      );
      _load();
    });
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, (PaymentFailureResponse res) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Payment failed (${res.message}). You can retry anytime.')),
      );
    });
    _load();
  }

  @override
  void dispose() {
    _razorpay.clear();
    super.dispose();
  }

  Future<void> _retryPayment(String orderId) async {
    try {
      final state = context.read<CustomerState>();
      final res = await state.api.post('/payments/$orderId/retry') as Map<String, dynamic>;
      final rp = res['razorpayOrder'] as Map<String, dynamic>;
      _razorpay.open({
        'key': rp['keyId'],
        'order_id': rp['id'],
        'amount': rp['amount'],
        'currency': rp['currency'],
        'name': 'Green Bells',
        'description': 'Retry Order Payment',
        'prefill': {'contact': state.api.user?.phone ?? ''},
      });
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await context.read<CustomerState>().api.get('/orders') as List<dynamic>;
      setState(() => _orders = res.cast<Map<String, dynamic>>());
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      setState(() => _loading = false);
    }
  }

  Future<void> _cancelOrder(String id) async {
    try {
      await context.read<CustomerState>().api.post('/orders/$id/cancel', {'reason': 'Customer cancelled'});
      await _load();
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _reportIssue(String orderId) async {
    final desc = TextEditingController();
    String issueType = 'DAMAGED';
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          title: const Text('Report Issue'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                value: issueType,
                items: const [
                  DropdownMenuItem(value: 'DAMAGED', child: Text('Damaged item')),
                  DropdownMenuItem(value: 'STALE', child: Text('Stale produce')),
                  DropdownMenuItem(value: 'MISSING', child: Text('Missing item')),
                  DropdownMenuItem(value: 'OTHER', child: Text('Other')),
                ],
                onChanged: (v) => setLocal(() => issueType = v!),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: desc,
                maxLines: 3,
                decoration: const InputDecoration(labelText: 'Describe the issue'),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Submit')),
          ],
        ),
      ),
    );
    if (ok == true && desc.text.trim().isNotEmpty) {
      await context.read<CustomerState>().api.post('/orders/$orderId/issues', {
        'issueType': issueType,
        'description': desc.text.trim(),
      });
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Issue submitted for admin review.')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('My Orders')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(child: Text(_error!))
              : _orders.isEmpty
                  ? const Center(child: Text('No orders yet.'))
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView.builder(
                        padding: const EdgeInsets.all(12),
                        itemCount: _orders.length,
                        itemBuilder: (_, idx) {
                          final o = _orders[idx];
                          final status = o['status'] as String;
                          final items = (o['items'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
                          final totalPaise = GbFormat.parseInt(o['total_paise']);

                          return Card(
                            margin: const EdgeInsets.only(bottom: 12),
                            child: Padding(
                              padding: const EdgeInsets.all(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(o['order_number'] as String,
                                          style: const TextStyle(fontWeight: FontWeight.w900, color: GreenBellsTheme.forest)),
                                      Chip(
                                        label: Text(GbFormat.statusLabel(status),
                                            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                                        backgroundColor: GreenBellsTheme.mint,
                                        visualDensity: VisualDensity.compact,
                                      ),
                                    ],
                                  ),
                                  Text(
                                    '${o['payment_method']} · ${o['payment_status']} · Placed ${GbFormat.dateTimeIst(o['placed_at'] as String?)}',
                                    style: const TextStyle(fontSize: 12, color: Colors.black54),
                                  ),
                                  const Divider(height: 16),
                                  ...items.map((it) => Text(
                                        '${it['quantity']}× ${it['product_name_snapshot']} (${it['product_unit_snapshot']}) — ${GbFormat.inr(GbFormat.parseInt(it['line_total_paise']))}',
                                        style: const TextStyle(fontSize: 13),
                                      )),
                                  const SizedBox(height: 8),
                                  Text('Total: ${GbFormat.inr(totalPaise)}',
                                      style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 15)),
                                  const SizedBox(height: 10),
                                  Wrap(
                                    spacing: 8,
                                    children: [
                                      if (o['payment_method'] == 'ONLINE' &&
                                          o['payment_status'] != 'PAID' &&
                                          status != 'CANCELLED')
                                        ElevatedButton(
                                          onPressed: () => _retryPayment(o['id'] as String),
                                          child: const Text('Retry Payment'),
                                        ),
                                      if (GbFormat.canCustomerCancel(status))
                                        OutlinedButton(
                                          style: OutlinedButton.styleFrom(foregroundColor: Colors.red),
                                          onPressed: () => _cancelOrder(o['id'] as String),
                                          child: const Text('Cancel Order'),
                                        ),
                                      if (status == 'DELIVERED')
                                        OutlinedButton(
                                          onPressed: () => _reportIssue(o['id'] as String),
                                          child: const Text('Report Issue'),
                                        ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    ),
    );
  }
}
