import 'package:flutter/foundation.dart';
import '../../core/api_client.dart';
import '../../core/models.dart';

class CustomerState extends ChangeNotifier {
  final ApiClient api = ApiClient(namespace: 'customer');

  bool ready = false;
  GbCart cart = GbCart.empty;
  List<GbCategory> categories = [];

  Future<void> init() async {
    await api.restoreSession();
    try {
      final cats = await api.get('/categories') as List<dynamic>;
      categories = cats.map((e) => GbCategory.fromJson(e as Map<String, dynamic>)).toList();
    } catch (_) {
      categories = [];
    }
    if (api.isLoggedIn) {
      await refreshCart();
    }
    ready = true;
    notifyListeners();
  }

  Future<void> refreshCart() async {
    if (!api.isLoggedIn) {
      cart = GbCart.empty;
      notifyListeners();
      return;
    }
    final data = await api.get('/cart') as Map<String, dynamic>;
    cart = GbCart.fromJson(data);
    notifyListeners();
  }

  Future<void> setCartQty(String productId, int quantity) async {
    final data = await api.put('/cart', {'productId': productId, 'quantity': quantity})
        as Map<String, dynamic>;
    cart = GbCart.fromJson(data);
    notifyListeners();
  }

  int qtyInCart(String productId) {
    for (final item in cart.items) {
      if (item.productId == productId) return item.quantity;
    }
    return 0;
  }

  Future<void> signOut() async {
    await api.clearSession();
    cart = GbCart.empty;
    notifyListeners();
  }
}
