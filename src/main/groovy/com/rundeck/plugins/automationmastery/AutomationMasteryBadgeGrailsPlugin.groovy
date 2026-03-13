package com.rundeck.plugins.automationmastery

import grails.plugins.Plugin

class AutomationMasteryBadgeGrailsPlugin extends Plugin {
    def grailsVersion = "6.1.2 > *"
    def title = "Automation Mastery Badge"
    def author = "OpenAI Codex"
    def description = "Dashboard badge that computes an Automation Mastery score and share link for the current user."
    def profiles = ['web']

    Closure doWithSpring() {{ ->
        automationLevelCalculator(AutomationLevelCalculator)
        linkedInShareService(LinkedInShareService)
        dashboardWidgetController(DashboardWidgetController, ref('automationLevelCalculator'), ref('linkedInShareService'))
        automationScoreService(AutomationScoreService, ref('sessionFactory'), ref('frameworkService'))
        automationMasteryUiPlugin(AutomationMasteryUiPluginFactory) {
            pluginRegistry = ref('rundeckPluginRegistry')
        }
    }}
}
