(function () {
    "use strict";

    var PROVIDER = "automation-mastery-plugin";
    var API_VERSION = 57;
    var MOUNT_ID = "automation-mastery-plugin-mount";
    var MENU_ID = "automation-mastery-menu-item";
    var MENU_LINK_SELECTOR = "#" + MENU_ID + " a";
    var STORAGE_PREFIX = "automation-mastery";
    var pluginData = typeof loadJsonData === "function" ? loadJsonData("uipluginData") || {} : {};
    var webUiToken = typeof loadJsonData === "function" ? loadJsonData("web_ui_token") || {} : {};
    var latestWidget = null;
    var menuHandlerInstalled = false;

    function pageProject() {
        return window.rundeckPage && typeof window.rundeckPage.project === "function"
            ? window.rundeckPage.project()
            : pluginData.project;
    }

    function currentPath() {
        return pluginData.path || (window.rundeckPage && window.rundeckPage.path && window.rundeckPage.path()) || "";
    }

    function autoRenderEnabled() {
        var path = currentPath();
        return path === "menu/home" || path === "menu/projectHome";
    }

    function apiUrl(path) {
        var base = pluginData.appBaseUrl || "/";
        return new URL(base.replace(/\/?$/, "/") + "api/" + API_VERSION + "/" + path.replace(/^\//, ""), window.location.origin).toString();
    }

    function mountContainer() {
        var existing = document.getElementById(MOUNT_ID);
        if (existing) {
            return existing;
        }

        var mount = document.createElement("div");
        mount.id = MOUNT_ID;
        mount.className = "automation-mastery-mount";
        document.body.appendChild(mount);
        return mount;
    }

    function setMountState(mount, state) {
        mount.setAttribute("data-visibility", state);
    }

    function formatNumber(value) {
        return new Intl.NumberFormat("en-US").format(value || 0);
    }

    function cleanUserValue(value) {
        return (value || "").replace(/\s+/g, " ").trim();
    }

    function levelRank(level) {
        var match = (level || "").match(/^L(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
    }

    function tierRank(tier) {
        return {
            Bronze: 1,
            Silver: 2,
            Gold: 3,
            Platinum: 4,
            Diamond: 5
        }[tier] || 0;
    }

    function currentTimestamp() {
        return new Date().toISOString();
    }

    function storageKey(username, suffix) {
        return [STORAGE_PREFIX, username || "user", suffix].join(":");
    }

    function persistUserSetting(key, value) {
        if (window.rundeckPage && typeof window.rundeckPage.persistUserSetting === "function") {
            window.rundeckPage.persistUserSetting(key, value);
            return;
        }
        try {
            window.localStorage.setItem(key, value);
        } catch (e) {
        }
    }

    function loadUserSetting(key) {
        if (window.rundeckPage && typeof window.rundeckPage.loadUserSetting === "function") {
            return window.rundeckPage.loadUserSetting(key);
        }
        try {
            return window.localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    }

    function writeJsonSetting(key, value) {
        persistUserSetting(key, JSON.stringify(value));
    }

    function readJsonSetting(key) {
        var value = loadUserSetting(key);
        if (!value) {
            return null;
        }
        try {
            return JSON.parse(value);
        } catch (e) {
            return null;
        }
    }

    function visibilityKey(username) {
        return storageKey(username, "visibility");
    }

    function acknowledgedKey(username) {
        return storageKey(username, "acknowledged");
    }

    function snapshotKey(username) {
        return storageKey(username, "snapshot");
    }

    function getVisibility(username) {
        var saved = loadUserSetting(visibilityKey(username));
        if (saved === "dismissed") {
            return "dismissed";
        }
        return saved === "minimized" ? "minimized" : "expanded";
    }

    function setVisibility(username, state) {
        var next = state === "dismissed" ? "dismissed" : (state === "minimized" ? "minimized" : "expanded");
        persistUserSetting(visibilityKey(username), next);
    }

    function getAcknowledged(username) {
        return readJsonSetting(acknowledgedKey(username));
    }

    function acknowledgeWidget(widget) {
        writeJsonSetting(acknowledgedKey(widget.username), {
            level: widget.level,
            tier: widget.tier,
            levelRank: widget.levelRank,
            tierRank: widget.tierRank,
            timestamp: currentTimestamp()
        });
    }

    function persistSnapshot(widget) {
        writeJsonSetting(snapshotKey(widget.username), widget);
    }

    function loadSnapshot(username) {
        var snapshot = readJsonSetting(snapshotKey(username));
        return snapshot ? normalizeWidget(snapshot) : null;
    }

    function hasProgressed(widget, acknowledged) {
        if (!acknowledged) {
            return false;
        }
        if ((widget.levelRank || levelRank(widget.level)) > (acknowledged.levelRank || levelRank(acknowledged.level))) {
            return true;
        }
        return (widget.tierRank || tierRank(widget.tier)) > (acknowledged.tierRank || tierRank(acknowledged.tier));
    }

    function credentialId(username, tier, level, executions) {
        return [
            "rundeck",
            "automation-mastery",
            username || "user",
            (tier || "bronze").toLowerCase(),
            (level || "L1").split(" ")[0].toLowerCase(),
            String(executions || 0)
        ].join("-");
    }

    function certificationUrl(widget) {
        var params = new URLSearchParams();
        params.set("startTask", "CERTIFICATION_NAME");
        params.set("name", "Automation Mastery Badge - " + widget.tier + " (" + widget.level + ")");
        params.set("organizationName", "Rundeck");
        params.set("issueYear", String(widget.issueYear));
        params.set("issueMonth", String(widget.issueMonth));
        params.set("certId", widget.credentialId);
        params.set("certUrl", widget.credentialUrl);
        return "https://www.linkedin.com/profile/add?" + params.toString();
    }

    function xShareUrl(widget) {
        var params = new URLSearchParams();
        params.set("text", widget.xShareMessage);
        params.set("url", widget.credentialUrl);
        return "https://twitter.com/intent/tweet?" + params.toString();
    }

    function normalizeWidget(widget) {
        var normalized = Object.assign({}, widget);
        normalized.levelRank = normalized.levelRank || levelRank(normalized.level);
        normalized.tierRank = normalized.tierRank || tierRank(normalized.tier);
        normalized.username = normalized.username || detectCurrentUser().username;
        normalized.userLabel = normalized.userLabel || normalized.username;
        normalized.issueYear = normalized.issueYear || new Date().getUTCFullYear();
        normalized.issueMonth = normalized.issueMonth || (new Date().getUTCMonth() + 1);
        normalized.credentialId = normalized.credentialId || credentialId(normalized.username, normalized.tier, normalized.level, normalized.executions);
        normalized.credentialUrl = normalized.credentialUrl || "https://www.rundeck.com/";
        normalized.xShareMessage = normalized.xShareMessage ||
            ("I reached " + (normalized.tier || "BRONZE").toUpperCase() + " Automation Mastery in Rundeck: " +
                (normalized.level || "L1 Beginner") + ", " + formatNumber(normalized.executions || 0) +
                " executions, " + Number(normalized.successRate || 0).toFixed(1) + "% success rate.");
        normalized.certificationAddUrl = normalized.certificationAddUrl || certificationUrl(normalized);
        normalized.xShareUrl = normalized.xShareUrl || xShareUrl(normalized);
        return normalized;
    }

    function detectCurrentUser() {
        var appUserMenu = document.querySelector("#appUser .dropdown-menu");
        if (appUserMenu) {
            var menuText = cleanUserValue(appUserMenu.textContent);
            var menuMatch = menuText.match(/Hi\s+([A-Za-z0-9._@-]+)!?/);
            if (menuMatch && menuMatch[1]) {
                return {
                    username: menuMatch[1],
                    userLabel: menuMatch[1]
                };
            }
        }

        var loginInput = document.querySelector("#login");
        if (loginInput && loginInput.value) {
            return {
                username: cleanUserValue(loginInput.value),
                userLabel: cleanUserValue(loginInput.value)
            };
        }

        var userProfileLink = document.querySelector("#appUser a[href='/user/profile']");
        if (userProfileLink) {
            var menu = userProfileLink.closest(".dropdown-menu");
            var profileText = cleanUserValue(menu && menu.textContent);
            var profileMatch = profileText.match(/Hi\s+([A-Za-z0-9._@-]+)!?/);
            if (profileMatch && profileMatch[1]) {
                return {
                    username: profileMatch[1],
                    userLabel: profileMatch[1]
                };
            }
        }

        var greeting = cleanUserValue(document.body.textContent).match(/Hi\s+([A-Za-z0-9._@-]+)!/);
        if (greeting && greeting[1]) {
            return {
                username: greeting[1],
                userLabel: greeting[1]
            };
        }

        return {
            username: "admin",
            userLabel: "admin"
        };
    }

    function fetchJson(url) {
        var headers = {
            Accept: "application/json",
            "X-Rundeck-ajax": "true",
            "X-Requested-With": "XMLHttpRequest"
        };

        if (webUiToken.URI && webUiToken.TOKEN) {
            headers["X-RUNDECK-TOKEN-URI"] = webUiToken.URI;
            headers["X-RUNDECK-TOKEN-KEY"] = webUiToken.TOKEN;
        }

        return fetch(url, {
            credentials: "same-origin",
            headers: headers
        }).then(function (response) {
            if (!response.ok) {
                return response.text().then(function (body) {
                    throw new Error("Request failed (" + response.status + "): " + url + (body ? " :: " + body.slice(0, 200) : ""));
                });
            }
            return response.text().then(function (body) {
                try {
                    return JSON.parse(body);
                } catch (error) {
                    throw new Error("Invalid JSON from " + url + " :: " + body.slice(0, 200));
                }
            });
        });
    }

    function fetchProjects() {
        if (pageProject()) {
            return Promise.resolve([{ name: pageProject() }]);
        }
        return fetchJson(apiUrl("projects"));
    }

    function fetchJobs(project) {
        return fetchJson(apiUrl("project/" + encodeURIComponent(project) + "/jobs?paginate=false"));
    }

    function fetchJobDetail(jobId) {
        return fetchJson(apiUrl("job/" + encodeURIComponent(jobId)));
    }

    function fetchExecutions(project, offset, acc) {
        var pageOffset = offset || 0;
        var collected = acc || [];
        return fetchJson(apiUrl("project/" + encodeURIComponent(project) + "/executions?max=200&offset=" + pageOffset)).then(function (payload) {
            var executions = payload.executions || [];
            var next = collected.concat(executions);
            var paging = payload.paging || {};
            if ((paging.offset || 0) + (paging.count || 0) >= (paging.total || 0)) {
                return next;
            }
            return fetchExecutions(project, pageOffset + (paging.count || executions.length), next);
        });
    }

    function normalizeJobDetail(detailPayload) {
        if (Array.isArray(detailPayload)) {
            return detailPayload[0] || {};
        }
        return detailPayload || {};
    }

    function countSteps(jobDetail) {
        var sequence = jobDetail.sequence || {};
        var commands = sequence.commands || [];
        return commands.length;
    }

    function badgeMarkup(options) {
        var settings = options || {};
        var tier = settings.tier || "Bronze";
        var level = settings.level || "L1";
        var userLabel = settings.userLabel || "user";
        var modifier = settings.compact ? " automation-mastery-badge--mini" : "";
        return [
            '<div class="automation-mastery-badge' + modifier + '" data-automation-badge data-tier="' + tier + '" aria-hidden="true">',
            '  <div class="automation-mastery-badge-glow"></div>',
            '  <div class="automation-mastery-badge-ribbon"><span data-automation-badge-tier>' + tier + '</span></div>',
            '  <div class="automation-mastery-badge-core">',
            '    <svg class="automation-mastery-badge-svg" viewBox="0 0 96 108" focusable="false" aria-hidden="true">',
            '      <defs>',
            '        <linearGradient id="automationMasteryBadgeFill" x1="0%" y1="0%" x2="100%" y2="100%">',
            '          <stop offset="0%" stop-color="var(--badge-tier-top)"></stop>',
            '          <stop offset="100%" stop-color="var(--badge-tier-bottom)"></stop>',
            '        </linearGradient>',
            '      </defs>',
            '      <path class="automation-mastery-badge-shadow" d="M48 6 16 18v28c0 24.8 15.3 44.6 32 51.8 16.7-7.2 32-27 32-51.8V18L48 6Z"></path>',
            '      <path class="automation-mastery-badge-shape" d="M48 8 18 19.5v26.2c0 23.1 13.8 41.3 30 48.2 16.2-6.9 30-25.1 30-48.2V19.5L48 8Z"></path>',
            '      <path class="automation-mastery-badge-inner" d="M48 18 28 25.7v18.1c0 16 9.1 28.5 20 34.1 10.9-5.6 20-18.1 20-34.1V25.7L48 18Z"></path>',
            '      <path class="automation-mastery-badge-circuit" d="M48 30v27m-15-13.5h30m-20-16 5 5-5 5m10 9 5 5-5 5"></path>',
            '      <circle class="automation-mastery-badge-node" cx="48" cy="30" r="3"></circle>',
            '      <circle class="automation-mastery-badge-node" cx="33" cy="43.5" r="3"></circle>',
            '      <circle class="automation-mastery-badge-node" cx="63" cy="43.5" r="3"></circle>',
            '      <circle class="automation-mastery-badge-node" cx="48" cy="57" r="3"></circle>',
            '    </svg>',
            '    <div class="automation-mastery-badge-user" data-automation-badge-user>' + userLabel + '</div>',
            '    <div class="automation-mastery-badge-level" data-automation-badge-level>' + level + '</div>',
            '  </div>',
            '</div>'
        ].join("");
    }

    function headerActionsMarkup(disabled) {
        return [
            '<div class="automation-mastery-header-actions">',
            '  <button type="button" class="automation-mastery-minimize-button" data-automation-minimize-button' + (disabled ? " disabled" : "") + ' title="Minimize Automation Mastery Badge" aria-label="Minimize Automation Mastery Badge">',
            '    <span aria-hidden="true">\u2212</span>',
            '  </button>',
            '</div>'
        ].join("");
    }

    function expandedShell(userLabel) {
        return [
            '<section class="automation-mastery-card" data-automation-mastery-widget>',
            '  <div class="automation-mastery-header">',
            '    ' + badgeMarkup(),
            '    <div class="automation-mastery-header-copy">',
            '      <p class="automation-mastery-eyebrow">Automation Mastery</p>',
            '      <h2>Automation Mastery Badge</h2>',
            '      <p class="automation-mastery-user" data-automation-user>for ' + userLabel + '</p>',
            '      <p class="automation-mastery-scope" data-automation-scope></p>',
            '    </div>',
            '    ' + headerActionsMarkup(false),
            '  </div>',
            '  <div class="automation-mastery-body">',
            '    <div class="automation-mastery-levels">',
            '      <div>',
            '        <span class="automation-mastery-label">Level</span>',
            '        <strong data-automation-level>Loading...</strong>',
            '      </div>',
            '      <div>',
            '        <span class="automation-mastery-label">Tier</span>',
            '        <strong class="automation-mastery-tier" data-automation-tier>Loading...</strong>',
            '      </div>',
            '    </div>',
            '    <div class="automation-mastery-stats">',
            '      <div class="automation-mastery-stat"><span>Executions</span><strong data-automation-executions>0</strong></div>',
            '      <div class="automation-mastery-stat"><span>Success rate</span><strong data-automation-success-rate>0.0%</strong></div>',
            '      <div class="automation-mastery-stat"><span>Jobs created</span><strong data-automation-jobs-created>0</strong></div>',
            '      <div class="automation-mastery-stat"><span>Complex workflows</span><strong data-automation-complex-workflows>0</strong></div>',
            '      <div class="automation-mastery-stat"><span>Shared jobs</span><strong data-automation-shared-jobs>0</strong></div>',
            '      <div class="automation-mastery-stat"><span>Score</span><strong data-automation-score>0.0</strong></div>',
            '    </div>',
            '  </div>',
            '  <div class="automation-mastery-footer">',
            '    <p class="automation-mastery-share-preview" data-automation-share-preview>Preparing LinkedIn certification...</p>',
            '    <div class="automation-mastery-share-actions">',
            '      <button type="button" class="btn btn-primary automation-mastery-share-button" data-automation-share-button>',
            '        <span class="automation-mastery-share-icon automation-mastery-share-icon--linkedin" aria-hidden="true">in</span>',
            '        <span>Add to LinkedIn Certifications</span>',
            '      </button>',
            '      <button type="button" class="btn automation-mastery-share-button automation-mastery-share-button--x" data-automation-x-share-button>',
            '        <span class="automation-mastery-share-icon automation-mastery-share-icon--x" aria-hidden="true">X</span>',
            '        <span>Post on X</span>',
            '      </button>',
            '    </div>',
            '  </div>',
            '</section>'
        ].join("");
    }

    function renderExpanded(widget, mount) {
        var safeWidget = normalizeWidget(widget);
        latestWidget = safeWidget;
        setMountState(mount, "expanded");
        mount.innerHTML = expandedShell(safeWidget.userLabel);

        var root = mount.querySelector("[data-automation-mastery-widget]");
        root.setAttribute("data-tier", safeWidget.tier);
        root.querySelector("[data-automation-level]").textContent = safeWidget.level;
        var tierNode = root.querySelector("[data-automation-tier]");
        tierNode.textContent = safeWidget.tier;
        tierNode.setAttribute("data-tier", safeWidget.tier);
        var badge = root.querySelector("[data-automation-badge]");
        if (badge) {
            badge.setAttribute("data-tier", safeWidget.tier);
        }
        root.querySelector("[data-automation-badge-tier]").textContent = safeWidget.tier;
        root.querySelector("[data-automation-badge-level]").textContent = safeWidget.level.split(" ")[0];
        root.querySelector("[data-automation-badge-user]").textContent = safeWidget.userLabel;
        root.querySelector("[data-automation-user]").textContent = "for " + safeWidget.userLabel;
        root.querySelector("[data-automation-scope]").textContent = "";
        root.querySelector("[data-automation-executions]").textContent = formatNumber(safeWidget.executions);
        root.querySelector("[data-automation-success-rate]").textContent = safeWidget.successRate.toFixed(1) + "%";
        root.querySelector("[data-automation-jobs-created]").textContent = formatNumber(safeWidget.jobsCreated);
        root.querySelector("[data-automation-complex-workflows]").textContent = formatNumber(safeWidget.complexWorkflows);
        root.querySelector("[data-automation-shared-jobs]").textContent = formatNumber(safeWidget.sharedJobs);
        root.querySelector("[data-automation-score]").textContent = safeWidget.score.toFixed(1);
        root.querySelector("[data-automation-share-preview]").textContent = safeWidget.profileMessage;
        root.querySelector("[data-automation-share-button]").addEventListener("click", function () {
            window.open(safeWidget.certificationAddUrl, "_blank", "noopener,noreferrer");
        });
        root.querySelector("[data-automation-x-share-button]").addEventListener("click", function () {
            window.open(safeWidget.xShareUrl, "_blank", "noopener,noreferrer");
        });
        root.querySelector("[data-automation-minimize-button]").addEventListener("click", function () {
            setVisibility(safeWidget.username, "minimized");
            acknowledgeWidget(safeWidget);
            renderMinimized(safeWidget, mount, function () {
                setVisibility(safeWidget.username, "expanded");
                renderExpanded(safeWidget, mount);
            });
        });
    }

    function renderError(detail, mount, snapshotWidget, currentUser) {
        var fallbackUser = currentUser || detectCurrentUser();
        var widget = snapshotWidget ? normalizeWidget(snapshotWidget) : normalizeWidget({
            tier: "Bronze",
            level: "L1 Beginner",
            executions: 0,
            successRate: 0,
            jobsCreated: 0,
            complexWorkflows: 0,
            sharedJobs: 0,
            score: 0,
            userLabel: fallbackUser.userLabel,
            username: fallbackUser.username,
            profileMessage: "Badge visible, but live data failed to load."
        });

        latestWidget = widget;
        setMountState(mount, "expanded");
        mount.innerHTML = [
            '<section class="automation-mastery-card" data-automation-mastery-widget data-tier="' + widget.tier + '">',
            '  <div class="automation-mastery-header">',
            '    ' + badgeMarkup({ tier: widget.tier, level: widget.level.split(" ")[0], userLabel: widget.userLabel }),
            '    <div class="automation-mastery-header-copy">',
            '      <p class="automation-mastery-eyebrow">Automation Mastery</p>',
            '      <h2>Automation Mastery Badge</h2>',
            '      <p class="automation-mastery-user" data-automation-user>for ' + widget.userLabel + '</p>',
            '      <p class="automation-mastery-scope" data-automation-scope></p>',
            '    </div>',
            '    ' + headerActionsMarkup(!snapshotWidget),
            '  </div>',
            '  <div class="automation-mastery-body">',
            '    <div class="automation-mastery-levels">',
            '      <div><span class="automation-mastery-label">Level</span><strong data-automation-level>Unavailable</strong></div>',
            '      <div><span class="automation-mastery-label">Tier</span><strong class="automation-mastery-tier" data-automation-tier>' + widget.tier + '</strong></div>',
            '    </div>',
            '    <div class="automation-mastery-stats">',
            '      <div class="automation-mastery-stat"><span>Executions</span><strong data-automation-executions>0</strong></div>',
            '      <div class="automation-mastery-stat"><span>Success rate</span><strong data-automation-success-rate>0.0%</strong></div>',
            '      <div class="automation-mastery-stat"><span>Jobs created</span><strong data-automation-jobs-created>0</strong></div>',
            '      <div class="automation-mastery-stat"><span>Complex workflows</span><strong data-automation-complex-workflows>0</strong></div>',
            '      <div class="automation-mastery-stat"><span>Shared jobs</span><strong data-automation-shared-jobs>0</strong></div>',
            '      <div class="automation-mastery-stat"><span>Score</span><strong data-automation-score>0.0</strong></div>',
            '    </div>',
            '  </div>',
            '  <div class="automation-mastery-footer">',
            '    <p class="automation-mastery-share-preview">Badge visible, but live data failed to load.</p>',
            '    <p class="automation-mastery-error-detail" data-automation-error-detail></p>',
            '    <button type="button" class="btn btn-primary automation-mastery-share-button" disabled>Add to LinkedIn Certifications</button>',
            '  </div>',
            '</section>'
        ].join("");

        mount.querySelector("[data-automation-error-detail]").textContent = detail || "";

        var minimizeButton = mount.querySelector("[data-automation-minimize-button]");
        if (minimizeButton && snapshotWidget) {
            minimizeButton.addEventListener("click", function () {
                setVisibility(widget.username, "minimized");
                renderMinimized(widget, mount, function () {
                    setVisibility(widget.username, "expanded");
                    renderError(detail, mount, snapshotWidget, currentUser);
                });
            });
        }
    }

    function medallionMarkup(widget) {
        return [
            '<div class="automation-mastery-medallion-wrap">',
            '  <button type="button" class="automation-mastery-medallion" data-automation-open-button title="Open Automation Mastery Badge" aria-label="Open Automation Mastery Badge">',
            '    ' + badgeMarkup({
                    tier: widget.tier,
                    level: widget.level.split(" ")[0],
                    userLabel: widget.userLabel,
                    compact: true
                }),
            '    <span class="automation-mastery-medallion-copy">',
            '      <span class="automation-mastery-medallion-title">Automation Mastery</span>',
            '      <span class="automation-mastery-medallion-tier">' + widget.tier + " " + widget.level.split(" ")[0] + '</span>',
            '    </span>',
            '  </button>',
            '  <button type="button" class="automation-mastery-medallion-dismiss" data-automation-dismiss-button title="Dismiss Automation Mastery Badge" aria-label="Dismiss Automation Mastery Badge">',
            '    <span aria-hidden="true">\u00d7</span>',
            '  </button>',
            '</div>'
        ].join("");
    }

    function renderMinimized(widget, mount, openHandler) {
        var safeWidget = normalizeWidget(widget);
        latestWidget = safeWidget;
        setMountState(mount, "minimized");
        mount.innerHTML = medallionMarkup(safeWidget);
        mount.querySelector("[data-automation-open-button]").addEventListener("click", openHandler);
        mount.querySelector("[data-automation-dismiss-button]").addEventListener("click", function () {
            setVisibility(safeWidget.username, "dismissed");
            acknowledgeWidget(safeWidget);
            renderDismissed(mount);
        });
    }

    function renderDismissed(mount) {
        setMountState(mount, "dismissed");
        mount.innerHTML = "";
    }

    function fetchWidget() {
        return fetchProjects().then(buildWidgetFromApi).then(function (widget) {
            persistSnapshot(widget);
            latestWidget = widget;
            return widget;
        });
    }

    function reopenBadge() {
        var currentUser = detectCurrentUser();
        var mount = mountContainer();
        var snapshot = latestWidget || loadSnapshot(currentUser.username);

        setVisibility(currentUser.username, "expanded");

        if (snapshot) {
            renderExpanded(snapshot, mount);
            return fetchWidget().then(function (widget) {
                renderExpanded(widget, mount);
            }).catch(function (error) {
                renderError(error && error.message, mount, snapshot, currentUser);
            });
        }

        setMountState(mount, "expanded");
        mount.innerHTML = expandedShell(currentUser.userLabel);
        return fetchWidget().then(function (widget) {
            renderExpanded(widget, mount);
        }).catch(function (error) {
            renderError(error && error.message, mount, null, currentUser);
        });
    }

    function ensureMenuEntry() {
        if (document.getElementById(MENU_ID)) {
            return;
        }

        var appAdmin = document.getElementById("appAdmin");
        if (!appAdmin) {
            return;
        }

        var menu = appAdmin.querySelector(".dropdown-menu");
        if (!menu) {
            return;
        }

        var reportLink = menu.querySelector("a[href='/menu/systemInfo']");
        var divider = reportLink ? reportLink.closest("li") : null;
        if (!divider || !divider.parentNode) {
            divider = menu.lastElementChild;
        }

        var li = document.createElement("li");
        li.id = MENU_ID;

        var link = document.createElement("a");
        link.href = "#";
        link.textContent = "Mastery Level";

        li.appendChild(link);

        if (divider && divider.parentNode === menu) {
            menu.insertBefore(li, divider.nextSibling);
        } else {
            menu.appendChild(li);
        }
    }

    function installMenuHandler() {
        if (menuHandlerInstalled) {
            return;
        }
        document.addEventListener("click", function (event) {
            var link = event.target && event.target.closest ? event.target.closest(MENU_LINK_SELECTOR) : null;
            if (!link) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            reopenBadge();
            var menu = link.closest(".dropdown-menu");
            if (window.jQuery && menu) {
                window.jQuery(menu).parent().removeClass("open");
            }
        }, true);
        menuHandlerInstalled = true;
    }

    function waitForRundeckPage(retries) {
        var remaining = typeof retries === "number" ? retries : 40;
        return new Promise(function (resolve) {
            if (window.rundeckPage) {
                resolve();
                return;
            }
            if (remaining <= 0) {
                resolve();
                return;
            }
            window.setTimeout(function () {
                waitForRundeckPage(remaining - 1).then(resolve);
            }, 100);
        });
    }

    function buildWidgetFromApi(projects) {
        var currentUser = detectCurrentUser();
        var username = currentUser.username;
        var issuedAt = new Date();
        var projectNames = projects.map(function (project) { return project.name; });

        return Promise.all(projectNames.map(function (projectName) {
            return Promise.all([
                fetchJobs(projectName),
                fetchExecutions(projectName)
            ]).then(function (results) {
                return {
                    jobs: results[0] || [],
                    executions: results[1] || []
                };
            });
        })).then(function (projectData) {
            var allJobs = [];
            var allExecutions = [];

            projectData.forEach(function (entry) {
                allJobs = allJobs.concat(entry.jobs);
                allExecutions = allExecutions.concat(entry.executions);
            });

            var userExecutions = allExecutions.filter(function (execution) {
                return execution.user === username;
            });

            var relevantJobIds = {};
            userExecutions.forEach(function (execution) {
                if (execution.job && execution.job.id) {
                    relevantJobIds[execution.job.id] = true;
                }
            });

            var jobsCreated = allJobs.filter(function (job) {
                return job.createdBy === username;
            });

            jobsCreated.forEach(function (job) {
                relevantJobIds[job.id] = true;
            });

            var executionCount = userExecutions.length;
            var successfulExecutions = userExecutions.filter(function (execution) {
                return execution.status === "succeeded";
            }).length;
            var successRate = executionCount ? (successfulExecutions / executionCount) * 100 : 0;

            var relevantJobs = allJobs.filter(function (job) {
                return !!relevantJobIds[job.id];
            });

            return Promise.all(relevantJobs.map(function (job) {
                return fetchJobDetail(job.id).then(normalizeJobDetail);
            })).then(function (jobDetails) {
                var complexWorkflows = jobDetails.filter(function (jobDetail) {
                    return countSteps(jobDetail) > 3;
                }).length;

                var jobUsers = {};
                allExecutions.forEach(function (execution) {
                    var job = execution.job || {};
                    if (!job.id || !relevantJobIds[job.id]) {
                        return;
                    }
                    if (!jobUsers[job.id]) {
                        jobUsers[job.id] = {};
                    }
                    if (execution.user) {
                        jobUsers[job.id][execution.user] = true;
                    }
                });

                var sharedJobs = Object.keys(jobUsers).filter(function (jobId) {
                    return Object.keys(jobUsers[jobId]).length > 1;
                }).length;

                var score =
                    (executionCount * 0.4) +
                    (successRate * 0.2) +
                    (jobsCreated.length * 0.2) +
                    (complexWorkflows * 0.1) +
                    (sharedJobs * 0.1);

                var tier = executionCount < 100 ? "Bronze" :
                    executionCount < 1000 ? "Silver" :
                    executionCount < 5000 ? "Gold" :
                    executionCount < 10000 ? "Platinum" : "Diamond";

                var level = score < 100 ? "L1 Beginner" :
                    score <= 300 ? "L2 Operator" :
                    score <= 800 ? "L3 Automation Builder" :
                    score <= 2000 ? "L4 Automation Architect" : "L5 Automation Champion";

                var widget = normalizeWidget({
                    username: username,
                    userLabel: currentUser.userLabel,
                    level: level,
                    tier: tier,
                    executions: executionCount,
                    successRate: Number(successRate.toFixed(1)),
                    jobsCreated: jobsCreated.length,
                    complexWorkflows: complexWorkflows,
                    sharedJobs: sharedJobs,
                    score: Number(score.toFixed(1)),
                    profileMessage:
                        "Add this credential to LinkedIn Licenses & certifications: " +
                        tier + " tier, " + level + ", " + formatNumber(executionCount) +
                        " executions, " + successRate.toFixed(1) + "% success rate.",
                    xShareMessage:
                        "I reached " + tier.toUpperCase() + " Automation Mastery in Rundeck: " +
                        level + ", " + formatNumber(executionCount) + " executions, " +
                        successRate.toFixed(1) + "% success rate.",
                    issueYear: issuedAt.getUTCFullYear(),
                    issueMonth: issuedAt.getUTCMonth() + 1,
                    credentialUrl: "https://www.rundeck.com/"
                });

                widget.xShareUrl = xShareUrl(widget);

                return widget;
            });
        });
    }

    function preferredState(widget) {
        var savedVisibility = getVisibility(widget.username);
        var acknowledged = getAcknowledged(widget.username);
        if (hasProgressed(widget, acknowledged)) {
            return "expanded";
        }
        if (savedVisibility === "dismissed") {
            return "dismissed";
        }
        return savedVisibility === "minimized" ? "minimized" : "expanded";
    }

    function boot() {
        installMenuHandler();
        ensureMenuEntry();
        var mount = mountContainer();
        var currentUser = detectCurrentUser();
        var savedVisibility = getVisibility(currentUser.username);
        var snapshot = loadSnapshot(currentUser.username);

        if (!autoRenderEnabled()) {
            renderDismissed(mount);
            return;
        }

        if (savedVisibility === "dismissed") {
            renderDismissed(mount);
        } else if (savedVisibility === "minimized" && snapshot) {
            renderMinimized(snapshot, mount, function () {
                setVisibility(currentUser.username, "expanded");
                renderExpanded(snapshot, mount);
            });
        } else {
            setMountState(mount, "expanded");
            mount.innerHTML = expandedShell(currentUser.userLabel);
        }

        waitForRundeckPage().then(function () {
            return fetchWidget().then(function (widget) {
                var state = preferredState(widget);
                if (state === "dismissed") {
                    renderDismissed(mount);
                    return;
                }
                if (state === "minimized") {
                    renderMinimized(widget, mount, function () {
                        setVisibility(widget.username, "expanded");
                        renderExpanded(widget, mount);
                    });
                    return;
                }
                renderExpanded(widget, mount);
            });
        }).catch(function (error) {
            var errorSnapshot = loadSnapshot(currentUser.username);
            if (errorSnapshot && getVisibility(currentUser.username) === "dismissed") {
                renderDismissed(mount);
                return;
            }
            if (errorSnapshot && getVisibility(currentUser.username) === "minimized") {
                renderMinimized(errorSnapshot, mount, function () {
                    setVisibility(currentUser.username, "expanded");
                    renderError(error && error.message, mount, errorSnapshot, currentUser);
                });
                return;
            }
            renderError(error && error.message, mount, errorSnapshot, currentUser);
        });
    }

    function ensureMounted() {
        installMenuHandler();
        ensureMenuEntry();
        if (!document.getElementById(MOUNT_ID)) {
            boot();
        }
    }

    function installRemounter() {
        var observer = new MutationObserver(function () {
            ensureMounted();
        });
        observer.observe(document.body, { childList: true, subtree: true });
        window.setInterval(ensureMounted, 1000);
        document.addEventListener("readystatechange", ensureMounted);
        window.addEventListener("load", ensureMounted);
        document.addEventListener("load.rundeck.page", function () {
            window.setTimeout(ensureMounted, 50);
            window.setTimeout(ensureMounted, 250);
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
    installRemounter();
})();
