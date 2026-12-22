import 'package:intl/intl.dart';

class GbFormat {
  static final _inrInt = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);
  static final _inrDec = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 2);

  static String inr(int paise) {
    final rupees = paise / 100.0;
    return rupees == rupees.truncateToDouble() ? _inrInt.format(rupees) : _inrDec.format(rupees);
  }

  static String statusLabel(String status) => status.replaceAll('_', ' ');

  static bool canCustomerCancel(String status) => status == 'PLACED' || status == 'CONFIRMED';

  static int remainingForFreeDelivery(int subtotalAfterDiscountPaise, int thresholdPaise) {
    final diff = thresholdPaise - subtotalAfterDiscountPaise;
    return diff > 0 ? diff : 0;
  }

  static String dateTimeIst(String? iso) {
    if (iso == null || iso.isEmpty) return '—';
    final dt = DateTime.tryParse(iso)?.toLocal();
    if (dt == null) return iso;
    return DateFormat('dd MMM, hh:mm a').format(dt);
  }
}
