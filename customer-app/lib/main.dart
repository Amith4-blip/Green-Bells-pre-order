import 'package:flutter/material.dart';
import 'package:green_bells_shared/green_bells_shared.dart';
import 'package:provider/provider.dart';
import 'pages/home/home_page.dart';
import 'state/customer_state.dart';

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
