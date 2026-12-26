import 'package:flutter/material.dart';
import 'package:green_bells_shared/green_bells_shared.dart';
import 'pages/deliveries/partner_home_page.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final api = ApiClient(namespace: 'partner');
  await api.restoreSession();
  runApp(GreenBellsPartnerApp(api: api));
}

class GreenBellsPartnerApp extends StatefulWidget {
  final ApiClient api;
  const GreenBellsPartnerApp({super.key, required this.api});

  @override
  State<GreenBellsPartnerApp> createState() => _GreenBellsPartnerAppState();
}

class _GreenBellsPartnerAppState extends State<GreenBellsPartnerApp> {
  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Green Bells Partner',
      debugShowCheckedModeBanner: false,
      theme: GreenBellsTheme.light(),
      home: !widget.api.isLoggedIn
          ? PhoneOtpAuthScreen(
              api: widget.api,
              role: 'DELIVERY_PARTNER',
              title: 'Partner Sign In',
              subtitle: 'Sign in with your Admin-registered mobile number to view assigned deliveries.',
              onAuthenticated: () => setState(() {}),
            )
          : PartnerHomeScreen(
              api: widget.api,
              onSignOut: () async {
                await widget.api.clearSession();
                setState(() {});
              },
            ),
    );
  }
}
