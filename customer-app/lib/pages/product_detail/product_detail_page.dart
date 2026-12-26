import 'package:flutter/material.dart';
import 'package:green_bells_shared/green_bells_shared.dart';
import 'package:provider/provider.dart';
import '../../models/catalogue_models.dart';
import '../../state/customer_state.dart';

class ProductDetailScreen extends StatelessWidget {
  final GbProduct product;

  const ProductDetailScreen({super.key, required this.product});

  @override
  Widget build(BuildContext context) {
    final state = context.watch<CustomerState>();
    final qty = state.qtyInCart(product.id);

    return Scaffold(
      appBar: AppBar(title: Text(product.name)),
      body: ListView(
        children: [
          SizedBox(
            height: 290,
            child: product.imageUrls.isNotEmpty
                ? PageView.builder(
                    itemCount: product.imageUrls.length,
                    itemBuilder: (_, i) => Image.network(product.imageUrls[i], fit: BoxFit.cover),
                  )
                : Container(
                    color: GreenBellsTheme.mint,
                    child: const Icon(Icons.eco, size: 88, color: GreenBellsTheme.forest),
                  ),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(product.category.name.toUpperCase(),
                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: GreenBellsTheme.emerald)),
                const SizedBox(height: 4),
                Text(product.name, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
                Text('Unit: ${product.unit}', style: const TextStyle(color: Colors.black54)),
                const SizedBox(height: 12),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      GbFormat.inr(product.effectivePricePaise),
                      style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w900, color: GreenBellsTheme.forest),
                    ),
                    if (product.offerPercent > 0) ...[
                      const SizedBox(width: 10),
                      Text(
                        GbFormat.inr(product.pricePaise),
                        style: const TextStyle(fontSize: 16, color: Colors.black45, decoration: TextDecoration.lineThrough),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        '${product.offerPercent.toStringAsFixed(0)}% OFF',
                        style: const TextStyle(fontSize: 14, color: GreenBellsTheme.emerald, fontWeight: FontWeight.w800),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  product.stockQty > 0 ? '${product.stockQty} available in stock' : 'Out of stock',
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    color: product.stockQty > 0 ? GreenBellsTheme.forest : Colors.red,
                  ),
                ),
                if (product.description != null && product.description!.isNotEmpty) ...[
                  const SizedBox(height: 14),
                  Text(product.description!, style: const TextStyle(height: 1.45)),
                ],
                const SizedBox(height: 20),
                Card(
                  color: GreenBellsTheme.mint.withValues(alpha: 0.45),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Sourced Directly From',
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: GreenBellsTheme.forest)),
                        const SizedBox(height: 6),
                        Text(product.farmer.name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w900)),
                        Text('${product.farmer.farmName} · ${product.farmer.village}'),
                        if (product.farmer.bio != null && product.farmer.bio!.isNotEmpty) ...[
                          const SizedBox(height: 6),
                          Text(product.farmer.bio!, style: const TextStyle(fontSize: 13, color: Colors.black87)),
                        ],
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: qty == 0
              ? ElevatedButton(
                  onPressed: product.stockQty <= 0 ? null : () => state.setCartQty(product.id, 1),
                  child: Text(product.stockQty <= 0 ? 'Out of Stock' : 'Add to Cart'),
                )
              : Row(
                  children: [
                    IconButton.filled(
                      onPressed: () => state.setCartQty(product.id, qty - 1),
                      icon: const Icon(Icons.remove),
                    ),
                    Expanded(
                      child: Center(
                        child: Text('$qty in cart', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                      ),
                    ),
                    IconButton.filled(
                      onPressed: qty >= product.stockQty ? null : () => state.setCartQty(product.id, qty + 1),
                      icon: const Icon(Icons.add),
                    ),
                  ],
                ),
        ),
      ),
    );
  }
}
