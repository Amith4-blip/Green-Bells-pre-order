import 'package:green_bells_shared/green_bells_shared.dart';

class PartnerCashSummary {
  final int toPickUp;
  final int outForDelivery;
  final int delivered;
  final int cashToHandInPaise;

  const PartnerCashSummary({
    required this.toPickUp,
    required this.outForDelivery,
    required this.delivered,
    required this.cashToHandInPaise,
  });

  static PartnerCashSummary fromOrders(List<Map<String, dynamic>> orders) {
    int toPickUp = 0;
    int outForDelivery = 0;
    int delivered = 0;
    int cashHeld = 0;

    for (final o in orders) {
      final status = o['status'] as String? ?? '';
      if (status == 'PACKED') toPickUp++;
      if (status == 'OUT_FOR_DELIVERY') outForDelivery++;
      if (status == 'DELIVERED') delivered++;

      final collected = GbFormat.parseInt(o['cash_collected_paise']);
      final handedInAt = o['cash_handed_in_at'];
      if (collected > 0 && handedInAt == null) {
        cashHeld += collected;
      }
    }
    return PartnerCashSummary(
      toPickUp: toPickUp,
      outForDelivery: outForDelivery,
      delivered: delivered,
      cashToHandInPaise: cashHeld,
    );
  }
}
