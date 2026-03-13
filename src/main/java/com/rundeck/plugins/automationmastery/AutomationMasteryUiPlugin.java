package com.rundeck.plugins.automationmastery;

import com.dtolabs.rundeck.core.plugins.Plugin;
import com.dtolabs.rundeck.core.plugins.PluginException;
import com.dtolabs.rundeck.core.plugins.PluginResourceLoader;
import com.dtolabs.rundeck.plugins.ServiceNameConstants;
import com.dtolabs.rundeck.plugins.descriptions.PluginDescription;
import com.dtolabs.rundeck.plugins.rundeck.UIPlugin;

import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.List;

@Plugin(name = AutomationMasteryUiPlugin.PROVIDER_NAME, service = ServiceNameConstants.UI)
@PluginDescription(
    title = AutomationMasteryUiPlugin.PLUGIN_TITLE,
    description = AutomationMasteryUiPlugin.PLUGIN_DESCRIPTION
)
public class AutomationMasteryUiPlugin implements UIPlugin, PluginResourceLoader {
    public static final String PROVIDER_NAME = "automation-mastery-plugin";
    public static final String PLUGIN_TITLE = "Automation Mastery Badge";
    public static final String PLUGIN_DESCRIPTION =
        "Injects a dashboard badge for the logged-in user's automation mastery score.";

    private static final List<String> SCRIPTS = Arrays.asList("automation-mastery/widget.js");
    private static final List<String> STYLES = Arrays.asList("automation-mastery/widget.css");
    private static final List<String> RESOURCES = Arrays.asList(
        "automation-mastery/widget.js",
        "automation-mastery/widget.css",
        "automation-mastery/widget.html"
    );

    @Override
    public List<String> listResources() {
        return RESOURCES;
    }

    @Override
    public InputStream openResourceStreamFor(final String name) throws PluginException, IOException {
        InputStream stream = this.getClass().getResourceAsStream("/" + name);
        if (stream == null) {
            stream = this.getClass().getClassLoader().getResourceAsStream(name);
        }
        if (stream == null && Thread.currentThread().getContextClassLoader() != null) {
            stream = Thread.currentThread().getContextClassLoader().getResourceAsStream(name);
        }
        return stream;
    }

    @Override
    public boolean doesApply(final String path) {
        return true;
    }

    @Override
    public List<String> resourcesForPath(final String path) {
        return RESOURCES;
    }

    @Override
    public List<String> scriptResourcesForPath(final String path) {
        return SCRIPTS;
    }

    @Override
    public List<String> styleResourcesForPath(final String path) {
        return STYLES;
    }

    @Override
    public List<String> requires(final String path) {
        return null;
    }
}
