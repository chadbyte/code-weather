import * as vscode from 'vscode';
import { WeatherService, WeatherType } from './weatherService';

export class WeatherStatusBar {
    private statusBarItem: vscode.StatusBarItem;

    constructor(private weatherService: WeatherService) {
        this.statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
        // Set no-op command to enable hover background color
        this.statusBarItem.command = 'code-weather.statusBarClick';
        this.statusBarItem.text = "$(loading~spin) Code Weather"; // Initial state
        this.statusBarItem.tooltip = "Analyzing React components...";
        this.statusBarItem.show();
    }

    public async update(documents: readonly vscode.TextDocument[]) {
        // Scan entire workspace for React files, excluding common patterns
        const files = await vscode.workspace.findFiles(
            '**/*.{js,jsx,ts,tsx}',
            '{**/node_modules/**,**/dist/**,**/build/**,**/.next/**,**/out/**,**/coverage/**}'
        );

        if (files.length === 0) {
            this.statusBarItem.text = "Code Weather";
            this.statusBarItem.tooltip = "No React files found in workspace";
            return;
        }

        let totalScore = 0;
        let componentCount = 0;

        for (const fileUri of files) {
            try {
                const document = await vscode.workspace.openTextDocument(fileUri);
                const weather = this.weatherService.getWeather(document);

                if (weather && weather.components.length > 0) {
                    weather.components.forEach(c => {
                        // Calculate health score for each component
                        const severity = {
                            '☀️': 0,
                            '🌥️': 20,
                            '💧': 40,
                            '⚡': 70,
                            '🌪️': 100
                        };
                        const healthScore = severity[c.weather] || 0;
                        totalScore += healthScore;
                        componentCount++;
                    });
                }
            } catch (error) {
                continue;
            }
        }

        if (componentCount === 0) {
            this.statusBarItem.text = "☀️ Code Weather";
            this.statusBarItem.tooltip = "No React components found (Clear skies!)";
            return;
        }

        // Calculate average score and determine weather
        const avgScore = Math.round(totalScore / componentCount);
        let overallWeather = '☀️';
        let healthMessage = 'Excellent';

        if (avgScore >= 70) {
            overallWeather = '🌪️';
            healthMessage = 'Critical - Needs Immediate Attention';
        } else if (avgScore >= 40) {
            overallWeather = '⚡';
            healthMessage = 'Poor - Refactoring Recommended';
        } else if (avgScore >= 20) {
            overallWeather = '💧';
            healthMessage = 'Fair - Some Improvements Needed';
        } else if (avgScore > 0) {
            overallWeather = '🌥️';
            healthMessage = 'Good - Minor Issues';
        }

        this.statusBarItem.text = `${overallWeather} Code Weather`;

        // Build structured tooltip using MarkdownString
        const tooltip = new vscode.MarkdownString();
        tooltip.isTrusted = true;
        tooltip.supportHtml = true;

        // Overall project health
        tooltip.appendMarkdown(`**Code Weather**\n\n`);
        tooltip.appendMarkdown(`Overall Health: **${avgScore}/100** ${overallWeather}\n\n`);
        tooltip.appendMarkdown(`${healthMessage}\n\n`);
        tooltip.appendMarkdown(`---\n\n`);

        // Get current active file weather
        const activeEditor = vscode.window.activeTextEditor;

        if (activeEditor && activeEditor.document.uri.scheme === 'file') {
            const currentDoc = activeEditor.document;
            if (currentDoc.fileName.match(/\.(jsx|tsx|js|ts)$/)) {
                const currentWeather = this.weatherService.getWeather(currentDoc);

                if (currentWeather && currentWeather.components.length > 0) {
                    const worstComp = currentWeather.components.reduce((worst, comp) => {
                        const severity = { '☀️': 0, '🌥️': 1, '💧': 2, '⚡': 3, '🌪️': 4 };
                        return (severity[comp.weather] || 0) > (severity[worst.weather] || 0) ? comp : worst;
                    });

                    const weatherNames = {
                        '☀️': 'Sunny',
                        '🌥️': 'Cloudy',
                        '💧': 'Rainy',
                        '⚡': 'Storm',
                        '🌪️': 'Disaster'
                    };

                    const weatherName = weatherNames[currentWeather.worstWeather] || '';
                    const fileName = vscode.workspace.asRelativePath(currentDoc.uri);

                    tooltip.appendMarkdown(`**Current File** ${currentWeather.worstWeather}\n\n`);
                    tooltip.appendMarkdown(`${fileName}\n\n`);
                    tooltip.appendMarkdown(`${weatherName} - ${worstComp.name}\n\n`);

                    if (worstComp.metrics) {
                        tooltip.appendMarkdown(`**Metrics**\n\n`);
                        tooltip.appendMarkdown(`- Component Lines: ${worstComp.metrics.lineCount}\n`);
                        tooltip.appendMarkdown(`- State Count: ${worstComp.metrics.stateCount}\n`);
                        tooltip.appendMarkdown(`- Effects: ${worstComp.metrics.effectCount}\n`);
                        tooltip.appendMarkdown(`- JSX Tags: ${worstComp.metrics.jsxTagCount}\n`);
                        tooltip.appendMarkdown(`- Inline Functions: ${worstComp.metrics.inlineFunctionCount}\n`);
                    }
                } else {
                    tooltip.appendMarkdown(`**Current File**\n\n`);
                    tooltip.appendMarkdown(`No React components found\n`);
                }
            }
        } else {
            tooltip.appendMarkdown(`**Current File**\n\n`);
            tooltip.appendMarkdown(`No file open\n`);
        }

        tooltip.appendMarkdown(`\n\n---\n\n`);
        tooltip.appendMarkdown(`[📊 Open Full Report](command:code-weather.showReport "Open detailed Code Weather report")`);

        this.statusBarItem.tooltip = tooltip;
    }

    public async showQuickMenu() {
        const activeEditor = vscode.window.activeTextEditor;

        // Build quick pick items
        const items: vscode.QuickPickItem[] = [
            {
                label: '$(graph) Open Full Report',
                description: 'View detailed analysis of all components',
                detail: undefined
            },
            {
                label: '$(refresh) Refresh Analysis',
                description: 'Clear cache and re-analyze all files',
                detail: undefined
            }
        ];

        // Add current file info if available
        if (activeEditor && activeEditor.document.uri.scheme === 'file') {
            const currentDoc = activeEditor.document;
            if (currentDoc.fileName.match(/\.(jsx|tsx|js|ts)$/)) {
                const currentWeather = this.weatherService.getWeather(currentDoc);

                if (currentWeather && currentWeather.components.length > 0) {
                    const worstComp = currentWeather.components.reduce((worst, comp) => {
                        const severity = { '☀️': 0, '🌥️': 1, '💧': 2, '⚡': 3, '🌪️': 4 };
                        return (severity[comp.weather] || 0) > (severity[worst.weather] || 0) ? comp : worst;
                    });

                    const weatherNames = {
                        '☀️': 'Sunny',
                        '🌥️': 'Cloudy',
                        '💧': 'Rainy',
                        '⚡': 'Storm',
                        '🌪️': 'Disaster'
                    };

                    const weatherName = weatherNames[currentWeather.worstWeather] || '';
                    const fileName = vscode.workspace.asRelativePath(currentDoc.uri);

                    if (worstComp.metrics) {
                        const detail = `Lines: ${worstComp.metrics.lineCount} | State: ${worstComp.metrics.stateCount} | Effects: ${worstComp.metrics.effectCount} | JSX: ${worstComp.metrics.jsxTagCount} | Inline Fn: ${worstComp.metrics.inlineFunctionCount}`;

                        items.unshift({
                            label: `${currentWeather.worstWeather} Current File: ${worstComp.name}`,
                            description: weatherName,
                            detail: detail
                        });
                    }
                }
            }
        }

        const selected = await vscode.window.showQuickPick(items, {
            placeHolder: 'Code Weather',
            title: 'Code Weather Menu'
        });

        if (selected) {
            if (selected.label.includes('Open Full Report')) {
                await this.showReport(vscode.workspace.textDocuments);
            } else if (selected.label.includes('Refresh Analysis')) {
                this.weatherService.clearAllCache();
                await this.update(vscode.workspace.textDocuments);
                vscode.window.showInformationMessage('Code Weather analysis refreshed!');
            }
        }
    }

    public async showReport(documents: readonly vscode.TextDocument[]) {
        let counts = {
            [WeatherType.Sunny]: 0,
            [WeatherType.Cloudy]: 0,
            [WeatherType.Rainy]: 0,
            [WeatherType.Storm]: 0,
            [WeatherType.Disaster]: 0
        };

        interface ComponentInfo {
            fileName: string;
            componentName: string;
            weather: WeatherType;
            healthScore: number;
            lineCount: number;
            fileLineCount: number;
            stateCount: number;
            effectCount: number;
            jsxTagCount: number;
            inlineFunctionCount: number;
        }

        const allComponents: ComponentInfo[] = [];

        // Scan entire workspace for React files, excluding common patterns
        // Uses VSCode's file.exclude and search.exclude settings automatically
        const files = await vscode.workspace.findFiles(
            '**/*.{js,jsx,ts,tsx}',
            '{**/node_modules/**,**/dist/**,**/build/**,**/.next/**,**/out/**,**/coverage/**}'
        );

        for (const fileUri of files) {
            try {
                const document = await vscode.workspace.openTextDocument(fileUri);
                const weather = this.weatherService.getWeather(document);

                if (weather && weather.components.length > 0) {
                    // Only process files that have React components
                    // Add all components from this file
                    weather.components.forEach(c => {
                        counts[c.weather]++;

                        // Collect detailed component info
                        if (c.metrics) {
                            // Calculate health score (0-100, lower is better)
                            const severity = {
                                '☀️': 0,
                                '🌥️': 20,
                                '💧': 40,
                                '⚡': 70,
                                '🌪️': 100
                            };
                            const healthScore = severity[c.weather] || 0;

                            allComponents.push({
                                fileName: vscode.workspace.asRelativePath(fileUri),
                                componentName: c.name,
                                weather: c.weather,
                                healthScore: healthScore,
                                lineCount: c.metrics.lineCount,
                                fileLineCount: document.lineCount,
                                stateCount: c.metrics.stateCount,
                                effectCount: c.metrics.effectCount,
                                jsxTagCount: c.metrics.jsxTagCount,
                                inlineFunctionCount: c.metrics.inlineFunctionCount
                            });
                        }
                    });
                }
            } catch (error) {
                continue;
            }
        }

        const total = counts[WeatherType.Sunny] + counts[WeatherType.Cloudy] +
                      counts[WeatherType.Rainy] + counts[WeatherType.Storm] +
                      counts[WeatherType.Disaster];

        // Create webview panel
        const panel = vscode.window.createWebviewPanel(
            'codeWeatherReport',
            'Code Weather Report',
            vscode.ViewColumn.One,
            {
                enableScripts: true,
                retainContextWhenHidden: true
            }
        );

        // Handle messages from webview (for opening files)
        panel.webview.onDidReceiveMessage(
            async message => {
                if (message.command === 'openFile') {
                    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
                    if (workspaceFolder) {
                        const fileUri = vscode.Uri.joinPath(workspaceFolder.uri, message.filePath);
                        const document = await vscode.workspace.openTextDocument(fileUri);
                        await vscode.window.showTextDocument(document, {
                            viewColumn: vscode.ViewColumn.One
                        });
                    }
                }
            },
            undefined,
            []
        );

        // Sort components by severity (worst first)
        const severity = {
            [WeatherType.Disaster]: 4,
            [WeatherType.Storm]: 3,
            [WeatherType.Rainy]: 2,
            [WeatherType.Cloudy]: 1,
            [WeatherType.Sunny]: 0
        };
        allComponents.sort((a, b) => severity[b.weather] - severity[a.weather]);

        // Find the greatest score healer (component that would improve codebase most if fixed)
        let topPriority = null;
        let maxImpactScore = 0;

        for (const comp of allComponents) {
            // Calculate impact score: combination of severity and excess metrics
            const severityScore = severity[comp.weather];

            // Count how many thresholds this component exceeds
            let excessScore = 0;
            if (comp.lineCount >= 300) excessScore += 3;
            else if (comp.lineCount >= 150) excessScore += 2;
            else if (comp.lineCount >= 80) excessScore += 1;

            if (comp.effectCount >= 5) excessScore += 3;
            else if (comp.effectCount >= 3) excessScore += 2;
            else if (comp.effectCount >= 1) excessScore += 1;

            if (comp.stateCount >= 8) excessScore += 3;
            else if (comp.stateCount >= 4) excessScore += 2;
            else if (comp.stateCount >= 2) excessScore += 1;

            if (comp.jsxTagCount >= 100) excessScore += 2;
            else if (comp.jsxTagCount >= 40) excessScore += 1;

            if (comp.inlineFunctionCount >= 6) excessScore += 2;
            else if (comp.inlineFunctionCount >= 3) excessScore += 1;

            const impactScore = severityScore * 10 + excessScore;

            if (impactScore > maxImpactScore) {
                maxImpactScore = impactScore;
                topPriority = comp;
            }
        }

        panel.webview.html = this.getReportHtml(counts, total, allComponents, topPriority);
    }

    private getReportHtml(
        counts: Record<WeatherType, number>,
        total: number,
        components: Array<{
            fileName: string;
            componentName: string;
            weather: WeatherType;
            healthScore: number;
            lineCount: number;
            fileLineCount: number;
            stateCount: number;
            effectCount: number;
            jsxTagCount: number;
            inlineFunctionCount: number;
        }>,
        topPriority: {
            fileName: string;
            componentName: string;
            weather: WeatherType;
            healthScore: number;
            lineCount: number;
            fileLineCount: number;
            stateCount: number;
            effectCount: number;
            jsxTagCount: number;
            inlineFunctionCount: number;
        } | null
    ): string {
        const componentRows = components.map((c, index) => {
            // Determine score color
            let scoreColor = '';
            if (c.healthScore === 0) scoreColor = 'color: var(--vscode-testing-iconPassed)';
            else if (c.healthScore <= 40) scoreColor = 'color: var(--vscode-editorWarning-foreground)';
            else scoreColor = 'color: var(--vscode-editorError-foreground)';

            return `
            <tr data-index="${index}" data-weather="${c.weather}" data-lines="${c.lineCount}" data-state="${c.stateCount}" data-effects="${c.effectCount}" data-jsx="${c.jsxTagCount}" data-inline="${c.inlineFunctionCount}" data-file="${c.fileName}">
                <td>${c.weather}</td>
                <td>
                    <strong>${c.componentName}</strong><br/>
                    <small style="cursor: pointer; color: var(--vscode-textLink-foreground); text-decoration: underline;" onclick="openFile('${c.fileName}')">${c.fileName}</small>
                </td>
                <td style="${scoreColor}; font-weight: bold;">${c.healthScore}</td>
                <td>${c.lineCount}</td>
                <td>${c.fileLineCount}</td>
                <td>${c.stateCount}</td>
                <td>${c.effectCount}</td>
                <td>${c.jsxTagCount}</td>
                <td>${c.inlineFunctionCount}</td>
            </tr>
        `;
        }).join('');

        return `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body {
            font-family: var(--vscode-font-family);
            padding: 20px;
            max-width: 1400px;
            margin: 0 auto;
            background-color: var(--vscode-editor-background);
            color: var(--vscode-editor-foreground);
        }
        h1 {
            color: var(--vscode-editor-foreground);
            border-bottom: 2px solid var(--vscode-panel-border);
            padding-bottom: 10px;
        }
        h2 {
            color: var(--vscode-editor-foreground);
        }
        h3 {
            color: var(--vscode-editor-foreground);
        }
        .summary {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 15px;
            margin: 20px 0;
        }
        .summary-card {
            background: var(--vscode-button-secondaryBackground);
            padding: 15px;
            border-radius: 8px;
            text-align: center;
            cursor: pointer;
            transition: all 0.2s;
            border: 1px solid var(--vscode-panel-border);
        }
        .summary-card:hover {
            background: var(--vscode-button-secondaryHoverBackground);
            transform: translateY(-2px);
        }
        .summary-card.active {
            background: var(--vscode-button-background);
            border: 2px solid var(--vscode-focusBorder);
        }
        .summary-card .icon {
            font-size: 32px;
            margin-bottom: 10px;
        }
        .summary-card .count {
            font-size: 24px;
            font-weight: bold;
            margin: 5px 0;
        }
        .summary-card .label {
            font-size: 14px;
            color: var(--vscode-descriptionForeground);
        }
        .filters {
            background: var(--vscode-editor-inactiveSelectionBackground);
            padding: 20px;
            border-radius: 8px;
            margin: 20px 0;
            border: 1px solid var(--vscode-panel-border);
        }
        .filter-buttons {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
        }
        .filter-btn {
            padding: 10px 16px;
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
            border: 1px solid var(--vscode-panel-border);
            border-radius: 6px;
            cursor: pointer;
            font-size: 14px;
            font-weight: 500;
            transition: all 0.2s;
            white-space: nowrap;
        }
        .filter-btn:hover {
            background: var(--vscode-button-secondaryHoverBackground);
            transform: translateY(-1px);
        }
        .filter-btn.active {
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border-color: var(--vscode-focusBorder);
        }
        .filter-btn.secondary {
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
        }
        button {
            padding: 8px 16px;
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 14px;
            font-weight: 600;
        }
        button:hover {
            background: var(--vscode-button-hoverBackground);
        }
        button.secondary {
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        button.secondary:hover {
            background: var(--vscode-button-secondaryHoverBackground);
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
        }
        th, td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid var(--vscode-panel-border);
        }
        th {
            background: var(--vscode-editor-inactiveSelectionBackground);
            font-weight: 600;
            position: sticky;
            top: 0;
            cursor: pointer;
            user-select: none;
            color: var(--vscode-editor-foreground);
        }
        th:hover {
            background: var(--vscode-list-hoverBackground);
        }
        th.sortable::after {
            content: ' ↕';
            opacity: 0.3;
        }
        th.sorted-asc::after {
            content: ' ↑';
            opacity: 1;
        }
        th.sorted-desc::after {
            content: ' ↓';
            opacity: 1;
        }
        tr:hover {
            background: var(--vscode-list-hoverBackground);
        }
        tr.hidden {
            display: none;
        }
        .total {
            font-size: 18px;
            font-weight: bold;
            margin: 20px 0;
            padding: 15px;
            background: var(--vscode-textBlockQuote-background);
            border-radius: 8px;
            text-align: center;
            border: 1px solid var(--vscode-panel-border);
        }
        .results-info {
            padding: 10px;
            background: var(--vscode-inputValidation-warningBackground);
            border: 1px solid var(--vscode-inputValidation-warningBorder);
            border-radius: 4px;
            margin: 10px 0;
            text-align: center;
            color: var(--vscode-inputValidation-warningForeground);
        }
        .top-priority {
            background: var(--vscode-inputValidation-errorBackground);
            color: var(--vscode-inputValidation-errorForeground);
            padding: 25px;
            border-radius: 12px;
            margin: 20px 0;
            border: 2px solid var(--vscode-inputValidation-errorBorder);
        }
        .top-priority h2 {
            margin: 0 0 15px 0;
            font-size: 24px;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .top-priority .component-name {
            font-size: 20px;
            font-weight: bold;
            margin: 10px 0;
        }
        .top-priority .file-path {
            font-size: 14px;
            opacity: 0.9;
            margin-bottom: 15px;
        }
        .priority-metrics {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
            gap: 15px;
            margin-top: 15px;
        }
        .priority-metric {
            background: var(--vscode-editor-inactiveSelectionBackground);
            padding: 12px;
            border-radius: 8px;
            text-align: center;
            border: 1px solid var(--vscode-panel-border);
        }
        .priority-metric .label {
            font-size: 12px;
            opacity: 0.8;
            margin-bottom: 5px;
            color: var(--vscode-descriptionForeground);
        }
        .priority-metric .value {
            font-size: 24px;
            font-weight: bold;
            color: var(--vscode-editor-foreground);
        }
        .impact-message {
            background: var(--vscode-textCodeBlock-background);
            padding: 15px;
            border-radius: 8px;
            margin-top: 15px;
            font-size: 16px;
            text-align: center;
            border: 1px solid var(--vscode-panel-border);
        }
        small {
            color: var(--vscode-descriptionForeground);
        }
    </style>
</head>
<body>
    <h1>🌤️ Code Weather Report</h1>

    <div class="total">
        Total Components Analyzed: ${total}
    </div>

    ${(() => {
        // Calculate overall codebase score
        const totalScore = components.reduce((sum, c) => sum + c.healthScore, 0);
        const avgScore = components.length > 0 ? Math.round(totalScore / components.length) : 0;

        let overallWeather = '☀️';
        let healthMessage = 'Excellent';
        let scoreColor = 'var(--vscode-testing-iconPassed)';

        if (avgScore >= 70) {
            overallWeather = '🌪️';
            healthMessage = 'Critical - Needs Immediate Attention';
            scoreColor = 'var(--vscode-editorError-foreground)';
        } else if (avgScore >= 40) {
            overallWeather = '⚡';
            healthMessage = 'Poor - Refactoring Recommended';
            scoreColor = 'var(--vscode-editorError-foreground)';
        } else if (avgScore >= 20) {
            overallWeather = '💧';
            healthMessage = 'Fair - Some Improvements Needed';
            scoreColor = 'var(--vscode-editorWarning-foreground)';
        } else if (avgScore > 0) {
            overallWeather = '🌥️';
            healthMessage = 'Good - Minor Issues';
            scoreColor = 'var(--vscode-editorWarning-foreground)';
        }

        return `
        <div style="background: var(--vscode-textBlockQuote-background); padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid var(--vscode-panel-border); text-align: center;">
            <div style="font-size: 48px; margin-bottom: 10px;">${overallWeather}</div>
            <div style="font-size: 32px; font-weight: bold; color: ${scoreColor}; margin-bottom: 10px;">${avgScore}</div>
            <div style="font-size: 18px; font-weight: 600; margin-bottom: 5px;">Overall Codebase Health</div>
            <div style="font-size: 14px; color: var(--vscode-descriptionForeground);">${healthMessage}</div>
            <div style="margin-top: 15px; font-size: 12px; color: var(--vscode-descriptionForeground);">
                Score Range: 0 (Perfect) - 100 (Critical)
            </div>
        </div>
        `;
    })()}


    ${topPriority ? `
    <div class="top-priority">
        <h2>🎯 Top Refactoring Priority</h2>
        <div class="component-name">${topPriority.weather} ${topPriority.componentName}</div>
        <div class="file-path">📁 ${topPriority.fileName}</div>

        <div class="priority-metrics">
            <div class="priority-metric">
                <div class="label">Lines</div>
                <div class="value">${topPriority.lineCount}</div>
            </div>
            <div class="priority-metric">
                <div class="label">State</div>
                <div class="value">${topPriority.stateCount}</div>
            </div>
            <div class="priority-metric">
                <div class="label">Effects</div>
                <div class="value">${topPriority.effectCount}</div>
            </div>
            <div class="priority-metric">
                <div class="label">JSX Tags</div>
                <div class="value">${topPriority.jsxTagCount}</div>
            </div>
            <div class="priority-metric">
                <div class="label">Inline Fn</div>
                <div class="value">${topPriority.inlineFunctionCount}</div>
            </div>
        </div>

        <div class="impact-message">
            💡 <strong>Why this matters:</strong> Refactoring this component will have the greatest positive impact on your codebase health.
            ${topPriority.weather === '🌪️' ? 'This is a disaster-level component that needs immediate attention!' :
              topPriority.weather === '⚡' ? 'This storm-level component is causing significant complexity.' :
              'This component is the biggest opportunity for improvement.'}
        </div>
    </div>
    ` : ''}

    <div class="summary">
        <div class="summary-card" data-weather="☀️" onclick="toggleWeatherFilter('☀️')">
            <div class="icon">☀️</div>
            <div class="count">${counts[WeatherType.Sunny]}</div>
            <div class="label">Sunny</div>
        </div>
        <div class="summary-card" data-weather="🌥️" onclick="toggleWeatherFilter('🌥️')">
            <div class="icon">🌥️</div>
            <div class="count">${counts[WeatherType.Cloudy]}</div>
            <div class="label">Cloudy</div>
        </div>
        <div class="summary-card" data-weather="💧" onclick="toggleWeatherFilter('💧')">
            <div class="icon">💧</div>
            <div class="count">${counts[WeatherType.Rainy]}</div>
            <div class="label">Rainy</div>
        </div>
        <div class="summary-card" data-weather="⚡" onclick="toggleWeatherFilter('⚡')">
            <div class="icon">⚡</div>
            <div class="count">${counts[WeatherType.Storm]}</div>
            <div class="label">Storm</div>
        </div>
        <div class="summary-card" data-weather="🌪️" onclick="toggleWeatherFilter('🌪️')">
            <div class="icon">🌪️</div>
            <div class="count">${counts[WeatherType.Disaster]}</div>
            <div class="label">Disaster</div>
        </div>
    </div>

    <div class="filters">
        <h3 style="margin-top: 0;">🎯 Quick Filters</h3>
        <div class="filter-buttons">
            <button onclick="filterByPreset('all')" class="filter-btn active" data-preset="all">
                📊 All Components
            </button>
            <button onclick="filterByPreset('needs-refactor')" class="filter-btn" data-preset="needs-refactor">
                🌪️ Needs Refactor (300+ lines)
            </button>
            <button onclick="filterByPreset('complex-state')" class="filter-btn" data-preset="complex-state">
                🧩 Complex State (4+ states)
            </button>
            <button onclick="filterByPreset('effect-heavy')" class="filter-btn" data-preset="effect-heavy">
                ⚙️ Effect Heavy (3+ effects)
            </button>
            <button onclick="filterByPreset('large-jsx')" class="filter-btn" data-preset="large-jsx">
                🏗️ Large JSX (100+ tags)
            </button>
            <button onclick="filterByPreset('inline-heavy')" class="filter-btn" data-preset="inline-heavy">
                λ Inline Heavy (6+ inline fn)
            </button>
            <button onclick="exportToCSV()" class="filter-btn secondary">
                💾 Export to CSV
            </button>
        </div>
    </div>

    <div class="results-info" id="resultsInfo"></div>

    <h2>Component Details</h2>
    <table id="componentTable">
        <thead>
            <tr>
                <th class="sortable" onclick="sortTable(0)">Weather</th>
                <th class="sortable" onclick="sortTable(1)">Component</th>
                <th class="sortable" onclick="sortTable(2)">Score</th>
                <th class="sortable" onclick="sortTable(3)">Comp Lines</th>
                <th class="sortable" onclick="sortTable(4)">File Lines</th>
                <th class="sortable" onclick="sortTable(5)">State</th>
                <th class="sortable" onclick="sortTable(6)">Effects</th>
                <th class="sortable" onclick="sortTable(7)">JSX Tags</th>
                <th class="sortable" onclick="sortTable(8)">Inline Fn</th>
            </tr>
        </thead>
        <tbody id="tableBody">
            ${componentRows}
        </tbody>
    </table>

    <p style="margin-top: 30px; color: #666; font-size: 14px;">
        💡 Tip: Keep components under 150 lines for clear skies!
    </p>

    <script>
        const vscode = acquireVsCodeApi();

        let activeWeatherFilters = new Set();
        let currentSortColumn = 2; // Default sort by Lines (descending)
        let sortDirection = 'desc';

        const allData = ${JSON.stringify(components)};

        function openFile(filePath) {
            vscode.postMessage({
                command: 'openFile',
                filePath: filePath
            });
        }

        function toggleWeatherFilter(weather) {
            const card = document.querySelector(\`[data-weather="\${weather}"]\`);
            if (activeWeatherFilters.has(weather)) {
                activeWeatherFilters.delete(weather);
                card.classList.remove('active');
            } else {
                activeWeatherFilters.add(weather);
                card.classList.add('active');
            }
            filterByPreset(currentPreset);
        }

        let currentPreset = 'all';

        function filterByPreset(preset) {
            currentPreset = preset;

            // Update button states
            document.querySelectorAll('.filter-btn').forEach(btn => {
                if (btn.dataset.preset === preset) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });

            const rows = document.querySelectorAll('#tableBody tr');
            let visibleCount = 0;

            rows.forEach((row) => {
                const weather = row.dataset.weather;
                const lineCount = parseInt(row.dataset.lines);
                const stateCount = parseInt(row.dataset.state);
                const effectCount = parseInt(row.dataset.effects);
                const jsxTagCount = parseInt(row.dataset.jsx);
                const inlineFunctionCount = parseInt(row.dataset.inline);

                let show = true;

                // Weather filter (always apply if active)
                if (activeWeatherFilters.size > 0 && !activeWeatherFilters.has(weather)) {
                    show = false;
                }

                // Preset filters
                if (show) {
                    switch(preset) {
                        case 'all':
                            show = true;
                            break;
                        case 'needs-refactor':
                            show = lineCount >= 300;
                            break;
                        case 'complex-state':
                            show = stateCount >= 4;
                            break;
                        case 'effect-heavy':
                            show = effectCount >= 3;
                            break;
                        case 'large-jsx':
                            show = jsxTagCount >= 100;
                            break;
                        case 'inline-heavy':
                            show = inlineFunctionCount >= 6;
                            break;
                    }
                }

                row.classList.toggle('hidden', !show);
                if (show) visibleCount++;
            });

            // Update results info
            const resultsInfo = document.getElementById('resultsInfo');
            if (visibleCount < allData.length) {
                resultsInfo.textContent = \`Showing \${visibleCount} of \${allData.length} components\`;
                resultsInfo.style.display = 'block';
            } else {
                resultsInfo.style.display = 'none';
            }
        }

        function sortTable(columnIndex) {
            const tbody = document.getElementById('tableBody');
            const rows = Array.from(tbody.querySelectorAll('tr'));

            // Toggle sort direction if clicking same column
            if (currentSortColumn === columnIndex) {
                sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
            } else {
                sortDirection = 'desc'; // Default to descending for new column
                currentSortColumn = columnIndex;
            }

            // Remove all sort indicators
            document.querySelectorAll('th').forEach(th => {
                th.classList.remove('sorted-asc', 'sorted-desc');
            });

            // Add sort indicator to current column
            const th = document.querySelectorAll('th')[columnIndex];
            th.classList.add(sortDirection === 'asc' ? 'sorted-asc' : 'sorted-desc');

            // Sort rows
            rows.sort((a, b) => {
                let aVal, bVal;

                switch(columnIndex) {
                    case 0: // Weather - use severity
                        const severity = {'☀️': 0, '🌥️': 1, '💧': 2, '⚡': 3, '🌪️': 4};
                        aVal = severity[a.dataset.weather];
                        bVal = severity[b.dataset.weather];
                        break;
                    case 1: // Component name
                        aVal = a.querySelector('td:nth-child(2) strong').textContent.toLowerCase();
                        bVal = b.querySelector('td:nth-child(2) strong').textContent.toLowerCase();
                        break;
                    case 2: // Health Score
                        aVal = parseInt(a.querySelector('td:nth-child(3)').textContent);
                        bVal = parseInt(b.querySelector('td:nth-child(3)').textContent);
                        break;
                    case 3: // Component Lines
                        aVal = parseInt(a.dataset.lines);
                        bVal = parseInt(b.dataset.lines);
                        break;
                    case 4: // File Lines
                        aVal = parseInt(a.querySelector('td:nth-child(5)').textContent);
                        bVal = parseInt(b.querySelector('td:nth-child(5)').textContent);
                        break;
                    case 5: // State
                        aVal = parseInt(a.dataset.state);
                        bVal = parseInt(b.dataset.state);
                        break;
                    case 6: // Effects
                        aVal = parseInt(a.dataset.effects);
                        bVal = parseInt(b.dataset.effects);
                        break;
                    case 7: // JSX Tags
                        aVal = parseInt(a.dataset.jsx);
                        bVal = parseInt(b.dataset.jsx);
                        break;
                    case 8: // Inline functions
                        aVal = parseInt(a.dataset.inline);
                        bVal = parseInt(b.dataset.inline);
                        break;
                }

                if (typeof aVal === 'string') {
                    return sortDirection === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
                } else {
                    return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
                }
            });

            // Re-append rows in sorted order
            rows.forEach(row => tbody.appendChild(row));
        }


        function exportToCSV() {
            const rows = [
                ['Weather', 'Component', 'File', 'Score', 'Component Lines', 'File Lines', 'State', 'Effects', 'JSX Tags', 'Inline Functions']
            ];

            allData.forEach(data => {
                rows.push([
                    data.weather,
                    data.componentName,
                    data.fileName,
                    data.healthScore,
                    data.lineCount,
                    data.fileLineCount,
                    data.stateCount,
                    data.effectCount,
                    data.jsxTagCount,
                    data.inlineFunctionCount
                ]);
            });

            const csv = rows.map(row => row.join(',')).join('\\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'code-weather-report.csv';
            a.click();
            URL.revokeObjectURL(url);
        }

        // Initialize with default sort
        sortTable(2);
    </script>
</body>
</html>`;
    }
}
