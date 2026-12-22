import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/format.dart';
import '../../core/models.dart';
import '../../core/theme.dart';
import 'customer_state.dart';
import 'product_detail_screen.dart';
import 'cart_screen.dart';
import 'orders_screen.dart';

class CustomerHomeScreen extends StatefulWidget {
  const CustomerHomeScreen({super.key});

  @override
  State<CustomerHomeScreen> createState() => _CustomerHomeScreenState();
}

class _CustomerHomeScreenState extends State<CustomerHomeScreen> {
  final _searchCtrl = TextEditingController();
  String _activeCategory = 'all';
  List<GbProduct> _products = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadProducts();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadProducts() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final state = context.read<CustomerState>();
      final q = Uri.encodeQueryComponent(_searchCtrl.text.trim());
      final res = await state.api.get('/products?category=$_activeCategory&q=$q')
          as Map<String, dynamic>;
      final list = (res['products'] as List<dynamic>)
          .map((e) => GbProduct.fromJson(e as Map<String, dynamic>))
          .toList();
      setState(() => _products = list);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<CustomerState>();

    return Scaffold(
      appBar: AppBar(
        title: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('GREEN BELLS', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18)),
            Text('Farm-to-home fresh produce', style: TextStyle(fontSize: 11, color: Color(0xFFBBF7D0))),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'My Orders',
            icon: const Icon(Icons.receipt_long_outlined),
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const CustomerOrdersScreen()),
            ),
          ),
          IconButton(
            tooltip: 'Sign out',
            icon: const Icon(Icons.logout),
            onPressed: state.signOut,
          ),
        ],
      ),
      body: Column(
        children: [
          Container(
            color: GreenBellsTheme.forest,
            padding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
            child: TextField(
              controller: _searchCtrl,
              textInputAction: TextInputAction.search,
              onSubmitted: (_) => _loadProducts(),
              decoration: InputDecoration(
                hintText: 'Search vegetables, fruits, dairy, grains…',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: IconButton(
                  icon: const Icon(Icons.arrow_forward),
                  onPressed: _loadProducts,
                ),
              ),
            ),
          ),
          SizedBox(
            height: 50,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              children: [
                _catChip('all', 'All'),
                ...state.categories.map((c) => _catChip(c.slug, c.name)),
              ],
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _error != null
                    ? Center(child: Text(_error!))
                    : RefreshIndicator(
                        onRefresh: _loadProducts,
                        child: GridView.builder(
                          padding: const EdgeInsets.fromLTRB(12, 6, 12, 92),
                          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: 2,
                            mainAxisSpacing: 12,
                            crossAxisSpacing: 12,
                            childAspectRatio: 0.64,
                          ),
                          itemCount: _products.length,
                          itemBuilder: (_, idx) {
                            final product = _products[idx];
                            return ProductCard(
                              product: product,
                              quantityInCart: state.qtyInCart(product.id),
                              onTap: () => Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (_) => ProductDetailScreen(product: product),
                                ),
                              ),
                              onChangeQty: (qty) async {
                                try {
                                  await state.setCartQty(product.id, qty);
                                } catch (e) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(content: Text(e.toString())),
                                  );
                                }
                              },
                            );
                          },
                        ),
                      ),
          ),
        ],
      ),
      bottomSheet: state.cart.totalCount == 0
          ? null
          : SafeArea(
              child: Container(
                margin: const EdgeInsets.all(12),
                child: ElevatedButton(
                  onPressed: () => Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const CartScreen()),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('${state.cart.totalCount} items · ${GbFormat.inr(state.cart.totalPaise)}'),
                      const Row(
                        children: [
                          Text('View Cart'),
                          SizedBox(width: 4),
                          Icon(Icons.arrow_forward_rounded, size: 18),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
    );
  }

  Widget _catChip(String slug, String label) {
    final selected = _activeCategory == slug;
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        label: Text(label),
        selected: selected,
        selectedColor: GreenBellsTheme.forest,
        labelStyle: TextStyle(
          color: selected ? Colors.white : GreenBellsTheme.ink,
          fontWeight: FontWeight.w700,
          fontSize: 12,
        ),
        onSelected: (_) {
          setState(() => _activeCategory = slug);
          _loadProducts();
        },
      ),
    );
  }
}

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
