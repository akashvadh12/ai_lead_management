import '../../../core/state/view_state.dart';
import '../data/ai_analysis_repository.dart';
import '../domain/ai_analysis_record.dart';

class ProjectAnalysesCubit extends StreamCubit<List<AiAnalysisRecord>> {
  ProjectAnalysesCubit(AiAnalysisRepository repository, String orgId, String leadId, String projectId)
      : super(() => repository.watchAnalyses(orgId, leadId, projectId));
}

class AnalysisCubit extends StreamCubit<AiAnalysisRecord?> {
  AnalysisCubit(AiAnalysisRepository repository, String orgId, String leadId, String projectId, String analysisId)
      : super(() => repository.watchAnalysis(orgId, leadId, projectId, analysisId));
}
