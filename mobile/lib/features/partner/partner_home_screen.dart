import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/format.dart';
import '../../core/theme.dart';

class PartnerCashSummary {
  final int toPickUp;
  final int outForDelivery;
  final int delivered;
  final int cashToHandInPaise;

  const PartnerCashSummary({
    required this.toPickUp,
    required this.outForDelivery,
    required this.delivered,
    required this.cashToHandInPaise,
  });

  static PartnerCashSummary fromOrders(List<Map<String, dynamic>> orders) {
    int toPickUp = 0;
    int outForDelivery = 0;
    int delivered = 0;
    int cashHeld = 0;

    for (final o in orders) {
      final status = o['status'] as String? ?? '';
      if (status == 'PACKED') toPickUp++;
      if (status == 'OUT_FOR_DELIVERY') outForDelivery++;
      if (status == 'DELIVERED') delivered++;

      final collected = (o['cash_collected_paise'] as num?)?.toInt() ?? 0;
      final handedInAt = o['cash_handed_in_at'];
      if (collected > 0 && handedInAt == null) {
        cashHeld += collected;
      }
    }
    return PartnerCashSummary(
      toPickUp: toPickUp,
      outForDelivery: outForDelivery,
      delivered: delivered,
      cashToHandInPaise: cashHeld,
    );
  }
}

class PartnerHomeScreen extends StatefulWidget {
  final ApiClient api;
  final VoidCallback onSignOut;

  const PartnerHomeScreen({super.key, required this.api, required this.onSignOut});

  @override
  State<PartnerHomeScreen> createState() => _PartnerHomeScreenState();
}

class _PartnerHomeScreenState extends State<PartnerHomeScreen> {
  List<Map<String, dynamic>> _orders = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await widget.api.get('/deliveries/mine') as List<dynamic>;
      setState(() => _orders = res.cast<Map<String, dynamic>>());
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      setState(() => _loading = false);
    }
  }

  Future<void> _pickup(String orderId) async {
    try {
      await widget.api.post('/deliveries/$orderId/pickup');
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Marked Out for Delivery!')),
      );
      await _load();
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _completeDialog(Map<String, dynamic> order) async {
    final otpCtrl = TextEditingController();
    final isCod = order['payment_method'] == 'COD';
    final totalPaise = (order['total_paise'] as num).toInt();
    final cashCtrl = TextEditingController(text: (totalPaise / 100).toStringAsFixed(0));

    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Deliver ${order['order_number']}'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: otpCtrl,
              keyboardType: TextInputType.number,
              maxLength: 4,
              decoration: const InputDecoration(
                labelText: 'Customer 4-digit OTP',
                prefixIcon: Icon(Icons.pin_outlined),
              ),
            ),
            if (isCod) ...[
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: Colors.amber.shade50,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: Colors.amber.shade300),
                ),
                child: Text(
                  'COD Order — Collect ${GbFormat.inr(totalPaise)} cash',
                  style: const TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: cashCtrl,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(
                  labelText: 'Cash Collected (₹)',
                  prefixIcon: Icon(Icons.currency_rupee),
                ),
              ),
            ],
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Confirm Delivery')),
        ],
      ),
    );

    if (confirm != true) return;

    try {
      final collectedPaise = isCod ? ((double.tryParse(cashCtrl.text.trim()) ?? 0) * 100).round() : 0;
      await widget.api.post('/deliveries/${order['order_id']}/complete', {
        'otp': otpCtrl.text.trim(),
        if (isCod) 'cashCollectedPaise': collectedPaise,
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Order delivered and moved to Admin Delivered list!')),
      );
      await _load();
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _failDialog(Map<String, dynamic> order) async {
    final reasonCtrl = TextEditingController(text: 'Customer unavailable at address');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Mark Delivery Failed'),
        content: TextField(
          controller: reasonCtrl,
          maxLines: 2,
          decoration: const InputDecoration(labelText: 'Reason'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red.shade700),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Mark Failed'),
          ),
        ],
      ),
    );
    if (ok == true && reasonCtrl.text.trim().isNotEmpty) {
      try {
        await widget.api.post('/deliveries/${order['order_id']}/fail', {
          'reason': reasonCtrl.text.trim(),
        });
        await _load();
      } catch (e) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final summary = PartnerCashSummary.fromOrders(_orders);

    return Scaffold(
      appBar: AppBar(
        title: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('GREEN BELLS PARTNER', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
            Text('Assigned Deliveries & COD', style: TextStyle(fontSize: 11, color: Color(0xFFBBF7D0))),
          ],
        ),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: _load),
          IconButton(icon: const Icon(Icons.logout), onPressed: widget.onSignOut),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(child: Text(_error!))
              : RefreshIndicator(
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.all(14),
                    children: [
                      // Daily KPI & Cash-in-hand summary
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: GreenBellsTheme.forest,
                          borderRadius: BorderRadius.circular(18),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('COD Cash to Hand In',
                                style: TextStyle(color: Color(0xFFBBF7D0), fontSize: 12, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 4),
                            Text(
                              GbFormat.inr(summary.cashToHandInPaise),
                              style: const TextStyle(color: Colors.white, fontSize: 28, fontWeight: FontWeight.w900),
                            ),
                            const SizedBox(height: 12),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                _kpi('To Pick Up', summary.toPickUp),
                                _kpi('Out for Delivery', summary.outForDelivery),
                                _kpi('Delivered', summary.delivered),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      if (_orders.isEmpty)
                        const Padding(
                          padding: EdgeInsets.all(32),
                          child: Center(child: Text('No deliveries assigned yet.')),
                        )
                      else
                        ..._orders.map(_buildOrderCard),
                    ],
                  ),
                ),
    );
  }

  Widget _kpi(String label, int value) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('$value', style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w900)),
        Text(label, style: const TextStyle(color: Color(0xFFBBF7D0), fontSize: 11)),
      ],
    );
  }

  Widget _buildOrderCard(Map<String, dynamic> o) {
    final status = o['status'] as String;
    final addr = o['delivery_address_snapshot'] as Map<String, dynamic>? ?? {};
    final slot = o['slot_snapshot'] as Map<String, dynamic>? ?? {};
    final items = (o['items'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
    final totalPaise = (o['total_paise'] as num).toInt();
    final isCod = o['payment_method'] == 'COD';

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
                    style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 15, color: GreenBellsTheme.forest)),
                Chip(
                  label: Text(GbFormat.statusLabel(status),
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                  backgroundColor: GreenBellsTheme.mint,
                  visualDensity: VisualDensity.compact,
                ),
              ],
            ),
            Text(
              '${isCod ? "COD — Collect ${GbFormat.inr(totalPaise)}" : "ONLINE — ${o['payment_status']}"}',
              style: TextStyle(
                fontWeight: FontWeight.w800,
                fontSize: 13,
                color: isCod ? Colors.amber.shade900 : GreenBellsTheme.emerald,
              ),
            ),
            const Divider(height: 16),
            Text('${o['customer_name']} · ${o['customer_phone']}', style: const TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 2),
            Text(
              [addr['line1'], addr['line2'], addr['city'], addr['pincode']].where((e) => e != null && e.toString().isNotEmpty).join(', '),
              style: const TextStyle(color: Colors.black87, fontSize: 13),
            ),
            Text('Slot: ${slot['slotDate'] ?? ''} · ${slot['label'] ?? ''}',
                style: const TextStyle(fontSize: 12, color: Colors.black54)),
            const SizedBox(height: 8),
            ...items.map((it) => Text('• ${it['quantity']}× ${it['name']} (${it['unit']})', style: const TextStyle(fontSize: 12))),
            if (status == 'PACKED') ...[
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () => _pickup(o['order_id'] as String),
                  icon: const Icon(Icons.local_shipping_outlined),
                  label: const Text('Pick Up & Mark Out for Delivery'),
                ),
              ),
            ],
            if (status == 'OUT_FOR_DELIVERY') ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: ElevatedButton.icon(
                      onPressed: () => _completeDialog(o),
                      icon: const Icon(Icons.verified_outlined),
                      label: const Text('Deliver with OTP'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  OutlinedButton(
                    style: OutlinedButton.styleFrom(foregroundColor: Colors.red.shade700),
                    onPressed: () => _failDialog(o),
                    child: const Text('Failed'),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}
