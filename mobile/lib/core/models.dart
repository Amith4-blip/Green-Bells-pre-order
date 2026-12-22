class ApiConfig {
  // Override at build/run time with:
  // flutter run -t lib/main_customer.dart --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:4000/api/v1',
  );
}

class GbUser {
  final String id;
  final String role;
  final String name;
  final String? phone;

  const GbUser({required this.id, required this.role, required this.name, this.phone});

  factory GbUser.fromJson(Map<String, dynamic> json) => GbUser(
        id: json['id'] as String,
        role: json['role'] as String,
        name: json['name'] as String? ?? 'User',
        phone: json['phone'] as String?,
      );

  Map<String, dynamic> toJson() => {'id': id, 'role': role, 'name': name, 'phone': phone};
}

class GbCategory {
  final String id;
  final String slug;
  final String name;

  const GbCategory({required this.id, required this.slug, required this.name});

  factory GbCategory.fromJson(Map<String, dynamic> json) => GbCategory(
        id: json['id'] as String,
        slug: json['slug'] as String,
        name: json['name'] as String,
      );
}

class GbFarmer {
  final String id;
  final String name;
  final String farmName;
  final String village;
  final String? district;
  final String? state;
  final String? bio;

  const GbFarmer({
    required this.id,
    required this.name,
    required this.farmName,
    required this.village,
    this.district,
    this.state,
    this.bio,
  });

  factory GbFarmer.fromJson(Map<String, dynamic> json) => GbFarmer(
        id: json['id'] as String,
        name: json['name'] as String? ?? '',
        farmName: json['farmName'] as String? ?? '',
        village: json['village'] as String? ?? '',
        district: json['district'] as String?,
        state: json['state'] as String?,
        bio: json['bio'] as String?,
      );
}

class GbProduct {
  final String id;
  final String slug;
  final String name;
  final String? description;
  final String unit;
  final int pricePaise;
  final double offerPercent;
  final int effectivePricePaise;
  final int stockQty;
  final GbCategory category;
  final GbFarmer farmer;
  final List<String> imageUrls;

  const GbProduct({
    required this.id,
    required this.slug,
    required this.name,
    this.description,
    required this.unit,
    required this.pricePaise,
    required this.offerPercent,
    required this.effectivePricePaise,
    required this.stockQty,
    required this.category,
    required this.farmer,
    required this.imageUrls,
  });

  String? get primaryImageUrl => imageUrls.isNotEmpty ? imageUrls.first : null;

  factory GbProduct.fromJson(Map<String, dynamic> json) {
    final imgs = (json['images'] as List<dynamic>? ?? [])
        .map((e) => (e as Map<String, dynamic>)['url'] as String)
        .toList();
    return GbProduct(
      id: json['id'] as String,
      slug: json['slug'] as String,
      name: json['name'] as String,
      description: json['description'] as String?,
      unit: json['unit'] as String,
      pricePaise: (json['pricePaise'] as num).toInt(),
      offerPercent: (json['offerPercent'] as num).toDouble(),
      effectivePricePaise: (json['effectivePricePaise'] as num).toInt(),
      stockQty: (json['stockQty'] as num).toInt(),
      category: GbCategory.fromJson(json['category'] as Map<String, dynamic>),
      farmer: GbFarmer.fromJson(json['farmer'] as Map<String, dynamic>),
      imageUrls: imgs,
    );
  }
}

class GbAddress {
  final String id;
  final String label;
  final String recipientName;
  final String recipientPhone;
  final String line1;
  final String? line2;
  final String city;
  final String state;
  final String pincode;
  final bool isDefault;

  const GbAddress({
    required this.id,
    required this.label,
    required this.recipientName,
    required this.recipientPhone,
    required this.line1,
    this.line2,
    required this.city,
    required this.state,
    required this.pincode,
    required this.isDefault,
  });

  String get formatted => [line1, if (line2 != null && line2!.isNotEmpty) line2!, '$city - $pincode'].join(', ');

  factory GbAddress.fromJson(Map<String, dynamic> json) => GbAddress(
        id: json['id'] as String,
        label: json['label'] as String? ?? 'Home',
        recipientName: json['recipient_name'] as String,
        recipientPhone: json['recipient_phone'] as String,
        line1: json['line1'] as String,
        line2: json['line2'] as String?,
        city: json['city'] as String,
        state: json['state'] as String,
        pincode: json['pincode'].toString().trim(),
        isDefault: json['is_default'] as bool? ?? false,
      );
}

class GbDeliverySlot {
  final String id;
  final String slotDate;
  final String label;
  final int availableOrders;

  const GbDeliverySlot({
    required this.id,
    required this.slotDate,
    required this.label,
    required this.availableOrders,
  });

  factory GbDeliverySlot.fromJson(Map<String, dynamic> json) => GbDeliverySlot(
        id: json['id'] as String,
        slotDate: json['slot_date'].toString().split('T').first,
        label: json['label'] as String,
        availableOrders: (json['available_orders'] as num?)?.toInt() ?? 0,
      );
}

class GbCartItem {
  final String productId;
  final String name;
  final String unit;
  final String? imageUrl;
  final String farmerName;
  final int stockQty;
  final int quantity;
  final int unitMrpPaise;
  final double offerPercent;
  final int unitPricePaise;
  final int lineTotalPaise;

  const GbCartItem({
    required this.productId,
    required this.name,
    required this.unit,
    this.imageUrl,
    required this.farmerName,
    required this.stockQty,
    required this.quantity,
    required this.unitMrpPaise,
    required this.offerPercent,
    required this.unitPricePaise,
    required this.lineTotalPaise,
  });

  factory GbCartItem.fromJson(Map<String, dynamic> json) => GbCartItem(
        productId: json['productId'] as String,
        name: json['name'] as String,
        unit: json['unit'] as String,
        imageUrl: json['imageUrl'] as String?,
        farmerName: json['farmerName'] as String? ?? '',
        stockQty: (json['stockQty'] as num).toInt(),
        quantity: (json['quantity'] as num).toInt(),
        unitMrpPaise: (json['unitMrpPaise'] as num).toInt(),
        offerPercent: (json['offerPercent'] as num).toDouble(),
        unitPricePaise: (json['unitPricePaise'] as num).toInt(),
        lineTotalPaise: (json['lineTotalPaise'] as num).toInt(),
      );
}

class GbCart {
  final List<GbCartItem> items;
  final int subtotalPaise;
  final int discountPaise;
  final int deliveryFeePaise;
  final int totalPaise;
  final int freeDeliveryThresholdPaise;

  const GbCart({
    required this.items,
    required this.subtotalPaise,
    required this.discountPaise,
    required this.deliveryFeePaise,
    required this.totalPaise,
    required this.freeDeliveryThresholdPaise,
  });

  int get totalCount => items.fold(0, (s, i) => s + i.quantity);

  static const empty = GbCart(
    items: [],
    subtotalPaise: 0,
    discountPaise: 0,
    deliveryFeePaise: 0,
    totalPaise: 0,
    freeDeliveryThresholdPaise: 49900,
  );

  factory GbCart.fromJson(Map<String, dynamic> json) => GbCart(
        items: (json['items'] as List<dynamic>? ?? [])
            .map((e) => GbCartItem.fromJson(e as Map<String, dynamic>))
            .toList(),
        subtotalPaise: (json['subtotalPaise'] as num?)?.toInt() ?? 0,
        discountPaise: (json['discountPaise'] as num?)?.toInt() ?? 0,
        deliveryFeePaise: (json['deliveryFeePaise'] as num?)?.toInt() ?? 0,
        totalPaise: (json['totalPaise'] as num?)?.toInt() ?? 0,
        freeDeliveryThresholdPaise: (json['freeDeliveryThresholdPaise'] as num?)?.toInt() ?? 49900,
      );
}
