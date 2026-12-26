import 'package:flutter_test/flutter_test.dart';
import 'package:green_bells_shared/green_bells_shared.dart';

void main() {
  test('formats paise into Indian Rupee strings', () {
    expect(GbFormat.inr(59900), contains('599'));
    expect(GbFormat.inr(4050), contains('40.50'));
  });

  test('customer cancel allowed only before packing', () {
    expect(GbFormat.canCustomerCancel('PLACED'), isTrue);
    expect(GbFormat.canCustomerCancel('CONFIRMED'), isTrue);
    expect(GbFormat.canCustomerCancel('PACKED'), isFalse);
    expect(GbFormat.canCustomerCancel('OUT_FOR_DELIVERY'), isFalse);
    expect(GbFormat.canCustomerCancel('DELIVERED'), isFalse);
  });

  test('free delivery remaining calculation works cleanly', () {
    expect(GbFormat.remainingForFreeDelivery(30000, 49900), 19900);
    expect(GbFormat.remainingForFreeDelivery(49900, 49900), 0);
    expect(GbFormat.remainingForFreeDelivery(70000, 49900), 0);
  });
}
