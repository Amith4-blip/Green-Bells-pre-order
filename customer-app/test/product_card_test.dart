import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:green_bells_customer/models/catalogue_models.dart';
import 'package:green_bells_customer/pages/home/product_card.dart';

void main() {
  testWidgets('ProductCard shows offer badge, farmer village, price and ADD button', (tester) async {
    int lastQty = 0;
    const product = GbProduct(
      id: 'p-1',
      slug: 'dawn-spinach',
      name: 'Dawn Spinach (Palak)',
      unit: '500 g',
      pricePaise: 4500,
      offerPercent: 10,
      effectivePricePaise: 4050,
      stockQty: 20,
      category: GbCategory(id: 'c-1', slug: 'vegetables', name: 'Vegetables'),
      farmer: GbFarmer(id: 'f-1', name: 'Ramesh', farmName: 'Bio Cluster', village: 'Nelamangala'),
      imageUrls: [],
    );

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            width: 220,
            height: 340,
            child: ProductCard(
              product: product,
              quantityInCart: 0,
              onTap: () {},
              onChangeQty: (q) => lastQty = q,
            ),
          ),
        ),
      ),
    );

    expect(find.text('Dawn Spinach (Palak)'), findsOneWidget);
    expect(find.text('10% OFF'), findsOneWidget);
    expect(find.textContaining('Nelamangala'), findsOneWidget);

    await tester.tap(find.text('ADD'));
    expect(lastQty, 1);
  });
}
