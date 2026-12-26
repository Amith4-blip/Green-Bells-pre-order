import 'package:flutter/material.dart';
import 'package:green_bells_shared/green_bells_shared.dart';
import 'package:provider/provider.dart';
import '../../state/customer_state.dart';
import '../checkout/checkout_page.dart';

class CartScreen extends StatelessWidget {
  const CartScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = context.watch<CustomerState>();
    final cart = state.cart;
    final afterDiscount = cart.subtotalPaise - cart.discountPaise;
    final remainingFree = GbFormat.remainingForFreeDelivery(afterDiscount, cart.freeDeliveryThresholdPaise);

    return Scaffold(
      appBar: AppBar(title: const Text('My Cart')),
      body: cart.items.isEmpty
          ? const Center(child: Text('Your cart is empty. Add fresh farm produce!'))
          : ListView(
              padding: const EdgeInsets.all(14),
              children: [
                if (remainingFree > 0)
                  Container(
                    padding: const EdgeInsets.all(12),
                    margin: const EdgeInsets.only(bottom: 12),
                    decoration: BoxDecoration(
                      color: GreenBellsTheme.mint,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      'Add ${GbFormat.inr(remainingFree)} more for FREE delivery!',
                      style: const TextStyle(fontWeight: FontWeight.w700, color: GreenBellsTheme.forest),
                    ),
                  ),
                ...cart.items.map(
                  (item) => Card(
                    margin: const EdgeInsets.only(bottom: 10),
                    child: ListTile(
                      leading: Container(
                        width: 52,
                        height: 52,
                        decoration: BoxDecoration(
                          color: GreenBellsTheme.mint,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        clipBehavior: Clip.antiAlias,
                        child: item.imageUrl != null
                            ? Image.network(item.imageUrl!, fit: BoxFit.cover)
                            : const Icon(Icons.eco, color: GreenBellsTheme.forest),
                      ),
                      title: Text(item.name, style: const TextStyle(fontWeight: FontWeight.w800)),
                      subtitle: Text('${item.unit} · ${GbFormat.inr(item.unitPricePaise)} each'),
                      trailing: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          IconButton(
                            icon: const Icon(Icons.remove_circle_outline),
                            onPressed: () => state.setCartQty(item.productId, item.quantity - 1),
                          ),
                          Text('${item.quantity}', style: const TextStyle(fontWeight: FontWeight.w800)),
                          IconButton(
                            icon: const Icon(Icons.add_circle_outline),
                            onPressed: item.quantity >= item.stockQty
                                ? null
                                : () => state.setCartQty(item.productId, item.quantity + 1),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      children: [
                        _row('MRP Subtotal', GbFormat.inr(cart.subtotalPaise)),
                        _row('Offer Savings', '-${GbFormat.inr(cart.discountPaise)}', color: GreenBellsTheme.emerald),
                        _row('Delivery Fee', cart.deliveryFeePaise == 0 ? 'FREE' : GbFormat.inr(cart.deliveryFeePaise)),
                        const Divider(height: 18),
                        _row('Total Payable', GbFormat.inr(cart.totalPaise), bold: true),
                      ],
                    ),
                  ),
                ),
              ],
            ),
      bottomNavigationBar: cart.items.isEmpty
          ? null
          : SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: ElevatedButton(
                  onPressed: () => Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const CheckoutScreen()),
                  ),
                  child: Text('Proceed to Checkout · ${GbFormat.inr(cart.totalPaise)}'),
                ),
              ),
            ),
    );
  }

  Widget _row(String label, String value, {bool bold = false, Color? color}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: TextStyle(fontWeight: bold ? FontWeight.w900 : FontWeight.w500)),
          Text(value, style: TextStyle(fontWeight: bold ? FontWeight.w900 : FontWeight.w700, color: color)),
        ],
      ),
    );
  }
}
