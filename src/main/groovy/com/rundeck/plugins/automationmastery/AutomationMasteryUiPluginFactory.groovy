package com.rundeck.plugins.automationmastery

import com.dtolabs.rundeck.core.plugins.PluginRegistry
import com.dtolabs.rundeck.plugins.ServiceNameConstants
import com.dtolabs.rundeck.plugins.rundeck.UIPlugin
import org.springframework.beans.factory.BeanNameAware
import org.springframework.beans.factory.FactoryBean
import org.springframework.beans.factory.InitializingBean

class AutomationMasteryUiPluginFactory implements FactoryBean<UIPlugin>, InitializingBean, BeanNameAware {
    String beanName
    Class<?> objectType = AutomationMasteryUiPlugin
    boolean singleton = true
    PluginRegistry pluginRegistry

    @Override
    UIPlugin getObject() {
        new AutomationMasteryUiPlugin()
    }

    @Override
    void afterPropertiesSet() {
        pluginRegistry.registerPlugin(ServiceNameConstants.UI, AutomationMasteryUiPlugin.PROVIDER_NAME, beanName)
    }
}
