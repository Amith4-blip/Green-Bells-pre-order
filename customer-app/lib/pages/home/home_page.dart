import 'package:flutter/material.dart';
import 'package:green_bells_shared/green_bells_shared.dart';
import 'package:provider/provider.dart';
import '../../models/catalogue_models.dart';
import '../../state/customer_state.dart';
import '../cart/cart_page.dart';
import '../orders/orders_page.dart';
import '../product_detail/product_detail_page.dart';
import 'product_card.dart';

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
