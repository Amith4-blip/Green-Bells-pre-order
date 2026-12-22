import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/theme.dart';
import 'features/customer/auth_screen.dart';
import 'features/customer/customer_state.dart';
import 'features/customer/home_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(
    ChangeNotifierProvider(
      create: (_) => CustomerState()..init(),
      child: const GreenBellsCustomerApp(),
    ),
  );
}

class GreenBellsCustomerApp extends StatelessWidget {
  const GreenBellsCustomerApp({super.key});

  @override
  Widget build(BuildContext context) {
    final state = context.watch<CustomerState>();
    return MaterialApp(
      title: 'Green Bells',
      debugShowCheckedModeBanner: false,
      theme: GreenBellsTheme.light(),
      home: !state.ready
          ? const Scaffold(body: Center(child: CircularProgressIndicator()))
          : !state.api.isLoggedIn
              ? PhoneOtpAuthScreen(
                  api: state.api,
                  role: 'CUSTOMER',
                  title: 'Welcome to Green Bells',
                  subtitle: 'Fresh farm vegetables, fruits, dairy & grains delivered to your doorstep.',
                  onAuthenticated: () async {
                    await state.refreshCart();
                  },
                )
              : const CustomerHomeScreen(),
    );
  }
}
