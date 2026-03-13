package automationmastery

import com.dtolabs.rundeck.core.authorization.AuthContext
import com.dtolabs.rundeck.core.authorization.AuthContextProvider
import com.dtolabs.rundeck.core.authorization.AuthContextEvaluator
import com.rundeck.plugins.automationmastery.AutomationScoreService
import com.rundeck.plugins.automationmastery.AutomationLevelCalculator
import com.rundeck.plugins.automationmastery.DashboardWidgetController
import grails.converters.JSON
import org.rundeck.core.auth.AuthConstants

class AutomationMasteryController {
    static responseFormats = ['json']

    AutomationScoreService automationScoreService
    DashboardWidgetController dashboardWidgetController
    AuthContextProvider rundeckAuthContextProvider
    AuthContextEvaluator rundeckAuthContextEvaluator
    AutomationLevelCalculator automationLevelCalculator

    def summary() {
        final String requestedProject = params.project?.toString()
        final AuthContext authContext = resolveAuthContext(requestedProject)
        if (!authContext) {
            response.status = 403
            render(contentType: 'application/json', text: [success: false, error: 'Unauthorized'] as JSON)
            return
        }

        final List<String> projects = automationScoreService.accessibleProjects(authContext, requestedProject)
        if (requestedProject && !projects.contains(requestedProject)) {
            response.status = 403
            render(contentType: 'application/json', text: [success: false, error: 'Unauthorized for project'] as JSON)
            return
        }

        final String username = authContext.username ?: session.user?.toString()
        final def metrics = automationScoreService.calculateMetrics(username, authContext, requestedProject)
        final String scopeLabel = requestedProject ? "Project ${requestedProject}" : "All Accessible Projects"
        final def widget = dashboardWidgetController.buildWidgetData(metrics, projects, scopeLabel)

        render(
            contentType: 'application/json',
            text: [
                success  : true,
                widget   : widget,
                projects : projects,
                threshold: automationLevelCalculator.tierThresholds()
            ] as JSON
        )
    }

    private AuthContext resolveAuthContext(final String requestedProject) {
        if (requestedProject) {
            final def projectContext = rundeckAuthContextProvider.getAuthContextForSubjectAndProject(session.subject, requestedProject)
            final boolean allowed = rundeckAuthContextEvaluator.authorizeProjectResource(
                projectContext,
                AuthConstants.TYPE_PROJECT,
                AuthConstants.ACTION_READ,
                requestedProject
            )
            return allowed ? projectContext : null
        }
        return rundeckAuthContextProvider.getAuthContextForSubject(session.subject)
    }
}
