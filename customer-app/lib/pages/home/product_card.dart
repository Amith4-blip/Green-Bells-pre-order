import 'package:flutter/material.dart';
import 'package:green_bells_shared/green_bells_shared.dart';
import '../../models/catalogue_models.dart';

class ProductCard extends StatelessWidget {
  final GbProduct product;
  final int quantityInCart;
  final VoidCallback onTap;
  final ValueChanged<int> onChangeQty;

  const ProductCard({
    super.key,
    required this.product,
    required this.quantityInCart,
    required this.onTap,
    required this.onChangeQty,
  });

  @override
  Widget build(BuildContext context) {
    final outOfStock = product.stockQty <= 0;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  product.primaryImageUrl != null
                      ? Image.network(product.primaryImageUrl!, fit: BoxFit.cover)
                      : Container(
                          color: GreenBellsTheme.mint,
                          child: const Icon(Icons.eco, size: 48, color: GreenBellsTheme.forest),
                        ),
                  if (product.offerPercent > 0)
                    Positioned(
                      left: 8,
                      top: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                        decoration: BoxDecoration(
                          color: GreenBellsTheme.emerald,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          '${product.offerPercent.toStringAsFixed(0)}% OFF',
                          style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800),
                        ),
                      ),
                    ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    product.name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${product.unit} · ${product.farmer.village}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 11, color: Colors.black54),
                  ),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      Text(
                        GbFormat.inr(product.effectivePricePaise),
                        style: const TextStyle(
                          fontWeight: FontWeight.w900,
                          fontSize: 15,
                          color: GreenBellsTheme.forest,
                        ),
                      ),
                      if (product.offerPercent > 0) ...[
                        const SizedBox(width: 6),
                        Text(
                          GbFormat.inr(product.pricePaise),
                          style: const TextStyle(
                            fontSize: 11,
                            color: Colors.black45,
                            decoration: TextDecoration.lineThrough,
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 8),
                  if (outOfStock)
                    const Text('Out of stock', style: TextStyle(color: Colors.red, fontSize: 12, fontWeight: FontWeight.w700))
                  else if (quantityInCart == 0)
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton(
                        style: OutlinedButton.styleFrom(
                          foregroundColor: GreenBellsTheme.forest,
                          side: const BorderSide(color: GreenBellsTheme.forest),
                          padding: const EdgeInsets.symmetric(vertical: 6),
                        ),
                        onPressed: () => onChangeQty(1),
                        child: const Text('ADD', style: TextStyle(fontWeight: FontWeight.w800)),
                      ),
                    )
                  else
                    Container(
                      decoration: BoxDecoration(
                        color: GreenBellsTheme.forest,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          IconButton(
                            visualDensity: VisualDensity.compact,
                            icon: const Icon(Icons.remove, color: Colors.white, size: 18),
                            onPressed: () => onChangeQty(quantityInCart - 1),
                          ),
                          Text('$quantityInCart', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800)),
                          IconButton(
                            visualDensity: VisualDensity.compact,
                            icon: const Icon(Icons.add, color: Colors.white, size: 18),
                            onPressed: quantityInCart >= product.stockQty
                                ? null
                                : () => onChangeQty(quantityInCart + 1),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
