import 'package:flutter/material.dart';
import 'package:green_bells_shared/green_bells_shared.dart';
import 'package:provider/provider.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';
import '../../models/catalogue_models.dart';
import '../../state/customer_state.dart';
import '../orders/orders_page.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final Razorpay _razorpay = Razorpay();
  List<GbAddress> _addresses = [];
  List<GbDeliverySlot> _slots = [];
  String? _selectedAddressId;
  String? _selectedSlotId;
  String _paymentMethod = 'COD'; // 'COD' | 'ONLINE'
  final _notesCtrl = TextEditingController();
  bool _loading = true;
  bool _placing = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, _onRazorpaySuccess);
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, _onRazorpayError);
    _loadData();
  }

  @override
  void dispose() {
    _razorpay.clear();
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final api = context.read<CustomerState>().api;
      final addrRes = await api.get('/addresses') as List<dynamic>;
      final slotRes = await api.get('/delivery-slots') as List<dynamic>;
      final addrs = addrRes.map((e) => GbAddress.fromJson(e as Map<String, dynamic>)).toList();
      final slots = slotRes.map((e) => GbDeliverySlot.fromJson(e as Map<String, dynamic>)).toList();
      setState(() {
        _addresses = addrs;
        _slots = slots;
        _selectedAddressId = addrs.isNotEmpty
            ? addrs.firstWhere((a) => a.isDefault, orElse: () => addrs.first).id
            : null;
        _selectedSlotId = slots.isNotEmpty ? slots.first.id : null;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      setState(() => _loading = false);
    }
  }

  // Note: Online payment is confirmed ONLY via the verified server webhook,
  // never trusted from the client callback alone.
  void _onRazorpaySuccess(PaymentSuccessResponse _) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Payment submitted! Confirming with server webhook…')),
    );
    _goToOrders();
  }

  void _onRazorpayError(PaymentFailureResponse res) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Payment not completed (${res.message}). You can retry from My Orders.')),
    );
    _goToOrders();
  }

  void _goToOrders() {
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => const CustomerOrdersScreen()),
      (route) => route.isFirst,
    );
  }

  Future<void> _addAddressDialog() async {
    final line1 = TextEditingController();
    final city = TextEditingController(text: 'Bengaluru');
    final stateCtrl = TextEditingController(text: 'Karnataka');
    final pincode = TextEditingController();
    final name = TextEditingController(text: context.read<CustomerState>().api.user?.name ?? '');
    final phone = TextEditingController(text: context.read<CustomerState>().api.user?.phone ?? '+91');

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Delivery Address'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: name, decoration: const InputDecoration(labelText: 'Recipient Name')),
              const SizedBox(height: 8),
              TextField(controller: phone, decoration: const InputDecoration(labelText: 'Phone (+91...)')),
              const SizedBox(height: 8),
              TextField(controller: line1, decoration: const InputDecoration(labelText: 'House / Flat & Street')),
              const SizedBox(height: 8),
              TextField(controller: city, decoration: const InputDecoration(labelText: 'City')),
              const SizedBox(height: 8),
              TextField(controller: stateCtrl, decoration: const InputDecoration(labelText: 'State')),
              const SizedBox(height: 8),
              TextField(
                controller: pincode,
                keyboardType: TextInputType.number,
                maxLength: 6,
                decoration: const InputDecoration(labelText: '6-digit Pincode'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
        ],
      ),
    );

    if (ok == true) {
      try {
        await context.read<CustomerState>().api.post('/addresses', {
          'label': 'Home',
          'recipientName': name.text.trim(),
          'recipientPhone': phone.text.trim(),
          'line1': line1.text.trim(),
          'city': city.text.trim(),
          'state': stateCtrl.text.trim(),
          'pincode': pincode.text.trim(),
          'isDefault': _addresses.isEmpty,
        });
        await _loadData();
      } catch (e) {
        setState(() => _error = e.toString());
      }
    }
  }

  Future<void> _placeOrder() async {
    if (_selectedAddressId == null || _selectedSlotId == null) {
      setState(() => _error = 'Select a delivery address and slot.');
      return;
    }
    setState(() {
      _placing = true;
      _error = null;
    });
    try {
      final state = context.read<CustomerState>();
      final res = await state.api.post('/orders', {
        'addressId': _selectedAddressId,
        'deliverySlotId': _selectedSlotId,
        'paymentMethod': _paymentMethod,
        if (_notesCtrl.text.trim().isNotEmpty) 'customerNotes': _notesCtrl.text.trim(),
      }) as Map<String, dynamic>;

      await state.refreshCart();

      final rp = res['razorpayOrder'] as Map<String, dynamic>?;
      if (_paymentMethod == 'ONLINE' && rp != null) {
        _razorpay.open({
          'key': rp['keyId'],
          'order_id': rp['id'],
          'amount': rp['amount'],
          'currency': rp['currency'],
          'name': 'Green Bells',
          'description': 'Fresh Farm Produce Order',
          'prefill': {'contact': state.api.user?.phone ?? ''},
        });
        return;
      }

      final devOtp = res['devDeliveryOtp'] as String?;
      if (devOtp != null && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Order placed! Dev Delivery OTP: $devOtp')),
        );
      }
      _goToOrders();
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      setState(() => _placing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cart = context.watch<CustomerState>().cart;
    return Scaffold(
      appBar: AppBar(title: const Text('Checkout')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(14),
              children: [
                if (_error != null)
                  Container(
                    padding: const EdgeInsets.all(12),
                    margin: const EdgeInsets.only(bottom: 12),
                    decoration: BoxDecoration(color: Colors.red.shade50, borderRadius: BorderRadius.circular(12)),
                    child: Text(_error!, style: TextStyle(color: Colors.red.shade900)),
                  ),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Delivery Address', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    TextButton.icon(
                      onPressed: _addAddressDialog,
                      icon: const Icon(Icons.add_location_alt_outlined),
                      label: const Text('Add'),
                    ),
                  ],
                ),
                if (_addresses.isEmpty)
                  const Card(
                    child: Padding(
                      padding: EdgeInsets.all(14),
                      child: Text('No saved addresses yet. Tap Add above.'),
                    ),
                  )
                else
                  ..._addresses.map(
                    (a) => Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: RadioListTile<String>(
                        value: a.id,
                        groupValue: _selectedAddressId,
                        activeColor: GreenBellsTheme.forest,
                        title: Text('${a.label} · ${a.recipientName}', style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text('${a.formatted}\n${a.recipientPhone}'),
                        isThreeLine: true,
                        onChanged: (v) => setState(() => _selectedAddressId = v),
                      ),
                    ),
                  ),
                const SizedBox(height: 16),
                const Text('Delivery Slot', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                ..._slots.map(
                  (s) => Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: RadioListTile<String>(
                      value: s.id,
                      groupValue: _selectedSlotId,
                      activeColor: GreenBellsTheme.forest,
                      title: Text('${s.slotDate} · ${s.label}', style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text('${s.availableOrders} slots left'),
                      onChanged: (v) => setState(() => _selectedSlotId = v),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                const Text('Payment Method', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                Card(
                  child: Column(
                    children: [
                      RadioListTile<String>(
                        value: 'COD',
                        groupValue: _paymentMethod,
                        activeColor: GreenBellsTheme.forest,
                        title: const Text('Cash on Delivery (COD)', style: TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: const Text('Pay cash to delivery partner on arrival'),
                        onChanged: (v) => setState(() => _paymentMethod = v!),
                      ),
                      const Divider(height: 1),
                      RadioListTile<String>(
                        value: 'ONLINE',
                        groupValue: _paymentMethod,
                        activeColor: GreenBellsTheme.forest,
                        title: const Text('Online Payment (UPI / Card)', style: TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: const Text('Secured by Razorpay · Confirmed via verified webhook'),
                        onChanged: (v) => setState(() => _paymentMethod = v!),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: _notesCtrl,
                  decoration: const InputDecoration(labelText: 'Delivery note (optional)'),
                ),
              ],
            ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: ElevatedButton(
            onPressed: _placing ? null : _placeOrder,
            child: Text(_placing
                ? 'Placing Order…'
                : 'Place Order · ${GbFormat.inr(cart.totalPaise)}'),
          ),
        ),
      ),
    );
  }
}
