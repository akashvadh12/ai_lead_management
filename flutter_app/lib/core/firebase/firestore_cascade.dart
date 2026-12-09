import 'package:cloud_firestore/cloud_firestore.dart';

/// Deletes [refs] in order, in batches below Firestore's 500-write limit.
/// Callers order children before parents so Security Rules that read the
/// parent (e.g. project access for AI analyses) still see it.
Future<void> deleteInBatches(
  FirebaseFirestore db,
  List<DocumentReference<Map<String, dynamic>>> refs, {
  int batchSize = 400,
}) async {
  for (var i = 0; i < refs.length; i += batchSize) {
    final batch = db.batch();
    for (final ref in refs.skip(i).take(batchSize)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}
