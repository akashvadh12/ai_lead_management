import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/shared/pdf/pdf_document.dart';

List<ExportSection> _sections(bool hindi) => [
  ExportSection(
    id: 'summary',
    title: hindi ? 'सारांश' : 'Summary',
    text: hindi
        ? 'यह अस्पताल ऐप की योजना है। क्लाइंट के लिए तैयार संस्करण, प्रोजेक्ट प्रबंधन और समय-सीमा के साथ।\n• पहला चरण: आवश्यकताओं का विश्लेषण और डिज़ाइन\n• दूसरा चरण: विकास, परीक्षण और तैनाती — ₹ 5,00,000 का बजट'
        : 'Plan for the hospital app with timeline and budget.\n• Phase one: requirements and design\n• Phase two: build, test, deploy',
  ),
  ExportSection(
    id: 'transcript',
    title: hindi ? 'ट्रांसक्रिप्ट' : 'Transcript',
    text: List.generate(60, (i) => hindi ? 'वक्ता ${i + 1}: हमें ऐप की गति और सुरक्षा पर ध्यान देना होगा, संयुक्त परिवार की तरह।' : 'Speaker ${i + 1}: we need to focus on app speed and security of the system.').join('\n'),
  ),
];

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  for (final hindi in [false, true]) {
    testWidgets('builds a ${hindi ? 'Hindi' : 'English'} PDF fast', (tester) async {
      await tester.runAsync(() async {
        final sw = Stopwatch()..start();
        final bytes = await buildPdfBytes(
          title: hindi ? 'अस्पताल ऐप योजना' : 'Hospital app plan',
          subtitle: hindi ? 'संस्करण 2 · अस्पताल ऐप' : 'Version 2 · Hospital app',
          brandName: 'ResilienceSoft Briefly AI',
          footer: hindi ? 'योजना · ResilienceSoft Briefly AI' : 'Plan · ResilienceSoft Briefly AI',
          sections: _sections(hindi),
          logoBase64Png: base64Encode(File('assets/pdf_logo.png').readAsBytesSync()),
        );
        sw.stop();
        // ignore: avoid_print
        print('${hindi ? 'hindi' : 'english'}: ${sw.elapsedMilliseconds} ms, ${bytes.length} bytes');
        expect(String.fromCharCodes(bytes.take(5)), '%PDF-');
        File('/tmp/briefly_${hindi ? 'hi' : 'en'}.pdf').writeAsBytesSync(bytes);
      });
    });
  }
}
