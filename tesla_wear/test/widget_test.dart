import 'package:flutter_test/flutter_test.dart';
import 'package:tesla_wear/main.dart';

void main() {
  testWidgets('shows the companion setup with mock vehicles', (tester) async {
    await tester.pumpWidget(const TeslaWearCompanion());

    expect(find.text('Companion setup'), findsOneWidget);
    expect(find.text('Model Y'), findsOneWidget);
    expect(find.text('Model 3'), findsOneWidget);
  });
}
