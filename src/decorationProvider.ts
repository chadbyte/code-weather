import * as vscode from 'vscode';
import { WeatherService, WeatherType } from './weatherService';

export class WeatherDecorationProvider implements vscode.FileDecorationProvider {
    private _onDidChangeFileDecorations = new vscode.EventEmitter<vscode.Uri | undefined>();
    readonly onDidChangeFileDecorations = this._onDidChangeFileDecorations.event;

    constructor(private weatherService: WeatherService) { }

    refresh(uri?: vscode.Uri) {
        this._onDidChangeFileDecorations.fire(uri);
    }

    private async provideFolderDecoration(folderUri: vscode.Uri): Promise<vscode.FileDecoration | undefined> {
        // Find all React files in this folder (non-recursive for performance)
        const files = await vscode.workspace.fs.readDirectory(folderUri);

        let worstWeather = WeatherType.Sunny;
        let componentCount = 0;
        let totalLines = 0;

        const severity = {
            [WeatherType.Sunny]: 0,
            [WeatherType.Cloudy]: 1,
            [WeatherType.Rainy]: 2,
            [WeatherType.Storm]: 3,
            [WeatherType.Disaster]: 4
        };

        for (const [fileName, fileType] of files) {
            // Only process files (not subdirectories)
            if (fileType !== vscode.FileType.File) {
                continue;
            }

            // Only check React files
            if (!fileName.match(/\.(jsx|tsx|js|ts)$/)) {
                continue;
            }

            const fileUri = vscode.Uri.joinPath(folderUri, fileName);

            try {
                const document = await vscode.workspace.openTextDocument(fileUri);
                const weather = this.weatherService.getWeather(document);

                if (weather && weather.components.length > 0) {
                    componentCount += weather.components.length;

                    // Calculate total lines
                    weather.components.forEach(comp => {
                        totalLines += comp.lineCount;
                    });

                    // Track worst weather
                    if (severity[weather.worstWeather] > severity[worstWeather]) {
                        worstWeather = weather.worstWeather;
                    }
                }
            } catch (error) {
                // Skip files that can't be read
                continue;
            }
        }

        // Don't show decoration if no components found
        if (componentCount === 0) {
            return undefined;
        }

        const avgLines = Math.round(totalLines / componentCount);
        let tooltip = `${componentCount} component${componentCount > 1 ? 's' : ''} (avg ${avgLines} lines)`;

        return {
            badge: worstWeather,
            tooltip: tooltip
        };
    }

    async provideFileDecoration(uri: vscode.Uri): Promise<vscode.FileDecoration | undefined> {
        // Check if it's a directory
        try {
            const stat = await vscode.workspace.fs.stat(uri);
            if (stat.type === vscode.FileType.Directory) {
                return this.provideFolderDecoration(uri);
            }
        } catch (error) {
            return undefined;
        }

        // Only process relevant files
        if (!uri.path.match(/\.(jsx|tsx|js|ts)$/)) {
            return undefined;
        }

        // Try to find the document if it's already open
        let document = vscode.workspace.textDocuments.find(doc => doc.uri.toString() === uri.toString());

        // If not open, read it from disk
        if (!document) {
            try {
                document = await vscode.workspace.openTextDocument(uri);
            } catch (error) {
                return undefined;
            }
        }

        const weather = this.weatherService.getWeather(document);
        if (!weather) {
            return undefined;
        }

        if (weather.worstWeather === WeatherType.Sunny && weather.components.length === 0) {
            return undefined; // Don't decorate if no components found
        }

        // If disaster file
        if (weather.worstWeather === WeatherType.Disaster) {
            return {
                badge: WeatherType.Disaster,
                tooltip: "File too big to analyze (>1000 lines)",
                color: new vscode.ThemeColor('list.errorForeground')
            };
        }

        // Find the "worst" component for the tooltip
        const worstComponent = weather.components.reduce((prev, current) => {
            const severity = {
                [WeatherType.Sunny]: 0,
                [WeatherType.Cloudy]: 1,
                [WeatherType.Rainy]: 2,
                [WeatherType.Storm]: 3,
                [WeatherType.Disaster]: 4
            };
            return severity[current.weather] > severity[prev.weather] ? current : prev;
        }, weather.components[0]);

        if (!worstComponent) return undefined;

        let tooltip = "";

        // Build detailed metrics tooltip if available
        if (worstComponent.metrics) {
            const m = worstComponent.metrics;
            tooltip = `${worstComponent.name} - Weather: ${weather.worstWeather}\n\n`;
            tooltip += `Component length: ${m.lineCount} lines\n`;
            tooltip += `useState/useReducer: ${m.stateCount}\n`;
            tooltip += `useEffect: ${m.effectCount}\n`;
            tooltip += `JSX tags: ${m.jsxTagCount}\n`;
            tooltip += `Inline functions: ${m.inlineFunctionCount}`;

            if (m.hasHighJsxDensity) {
                tooltip += `\n⚠️ High JSX density detected`;
            }
        } else {
            // Fallback to simple tooltip
            switch (weather.worstWeather) {
                case WeatherType.Sunny:
                    tooltip = `Perfect weather! Clean ${worstComponent.lineCount}-line component`;
                    break;
                case WeatherType.Cloudy:
                    tooltip = `A bit cloudy — ${worstComponent.lineCount}-line component`;
                    break;
                case WeatherType.Rainy:
                    tooltip = `Raining hard 💧 ${worstComponent.lineCount}-line component detected`;
                    break;
                case WeatherType.Storm:
                    tooltip = `Monster alert ⚡ ${worstComponent.lineCount}-line component found!`;
                    break;
            }
        }

        return {
            badge: weather.worstWeather,
            tooltip: tooltip
        };
    }
}
