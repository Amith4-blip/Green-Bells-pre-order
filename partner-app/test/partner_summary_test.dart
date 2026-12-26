import 'package:flutter_test/flutter_test.dart';
import 'package:green_bells_partner/pages/deliveries/partner_cash_summary.dart';

void main() {
  test('computes partner KPI counts and unsettled COD cash correctly', () {
    final summary = PartnerCashSummary.fromOrders([
      {'status': 'PACKED', 'cash_collected_paise': 0, 'cash_handed_in_at': null},
      {'status': 'OUT_FOR_DELIVERY', 'cash_collected_paise': 0, 'cash_handed_in_at': null},
      {'status': 'DELIVERED', 'cash_collected_paise': 25000, 'cash_handed_in_at': null},
      {'status': 'DELIVERED', 'cash_collected_paise': 15000, 'cash_handed_in_at': '2026-12-22T10:00:00Z'},
    ]);

    expect(summary.toPickUp, 1);
    expect(summary.outForDelivery, 1);
    expect(summary.delivered, 2);
    // Only the unsettled ₹250 counts toward cash to hand in.
    expect(summary.cashToHandInPaise, 25000);
  });
}
