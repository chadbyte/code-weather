import * as vscode from 'vscode';
import { MetricsCalculator, ComponentMetrics } from './metrics';

export enum WeatherType {
    Sunny = '☀️',
    Cloudy = '🌥️',
    Rainy = '💧',
    Storm = '⚡',
    Disaster = '🌪️'
}

export interface ComponentWeather {
    name: string;
    lineCount: number;
    weather: WeatherType;
    startLine: number;
    metrics?: ComponentMetrics; // Optional detailed metrics
}

export interface FileWeather {
    uri: string;
    components: ComponentWeather[];
    worstWeather: WeatherType;
}

export class WeatherService {
    private cache = new Map<string, FileWeather>();
    private metricsCalculator = new MetricsCalculator();

    // Regex for detecting functional components (PascalCase function or const assignment)
    // Handles: function MyComp, const MyComp =, export function MyComp, export const MyComp
    private readonly funcRegex = /(?:export\s+)?(?:function\s+([A-Z][a-zA-Z0-9]+)|(?:const|let|var)\s+([A-Z][a-zA-Z0-9]+)\s*[:=])/;
    // Regex for detecting JSX (matches JSX elements anywhere in the function)
    // Matches: <ComponentName, <div, <>, return <, => <, etc.
    private readonly jsxRegex = /<[A-Z][a-zA-Z0-9]*|<[a-z][a-zA-Z0-9-]*|<>/;

    public getWeather(document: vscode.TextDocument): FileWeather | undefined {
        const cached = this.cache.get(document.uri.toString());
        if (cached) {
            return cached;
        }

        // Always analyze to find components, even for large files
        const result = this.analyzeDocument(document);

        // If file is >1000 lines and has components, mark as disaster
        if (document.lineCount > 1000 && result.components.length > 0) {
            result.worstWeather = WeatherType.Disaster;
            // Mark all components in this file as disaster
            result.components.forEach(c => {
                c.weather = WeatherType.Disaster;
            });
        }

        return result;
    }

    public clearCache(uri: vscode.Uri) {
        this.cache.delete(uri.toString());
    }

    public clearAllCache() {
        this.cache.clear();
    }

    private analyzeDocument(document: vscode.TextDocument): FileWeather {
        const text = document.getText();
        const lines = text.split('\n');
        const components: ComponentWeather[] = [];

        let currentFunctionStart: number | null = null;
        let currentFunctionName: string | null = null;
        let braceCount = 0;
        let inFunction = false;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();

            // Check for function start if not already in one
            if (!inFunction) {
                const match = line.match(this.funcRegex);
                if (match) {
                    // match[1] is function declaration, match[2] is const assignment
                    const name = match[1] || match[2];
                    if (name) {
                        currentFunctionStart = i;
                        currentFunctionName = name;
                        inFunction = true;
                        braceCount = 0; // Reset brace count
                    }
                }
            }

            if (inFunction) {
                // Count braces to find end of function
                // This is a very naive brace counter, but sufficient for MVP as requested
                const openBraces = (line.match(/\{/g) || []).length;
                const closeBraces = (line.match(/\}/g) || []).length;
                braceCount += openBraces - closeBraces;

                // Check for JSX return within the function
                if (this.jsxRegex.test(line)) {
                    // Mark this as a candidate component, but we need to wait for end of function to measure lines
                }

                // If brace count hits 0 (or less, if malformed) and we started with some braces, we are done
                // Note: We need to be careful about the first line. 
                // Usually function start line has an opening brace.
                if (braceCount <= 0 && currentFunctionStart !== null) {
                    const endLine = i;
                    const lineCount = endLine - currentFunctionStart + 1;

                    // Only add if it looks like a component (has JSX return)
                    // For MVP optimization, we can check the content of the function block for JSX return
                    // simpler: just check if the block contained a return statement with JSX
                    const functionBody = lines.slice(currentFunctionStart, endLine + 1).join('\n');
                    if (this.jsxRegex.test(functionBody)) {
                        // Calculate detailed metrics
                        const metrics = this.metricsCalculator.calculateMetrics(
                            functionBody,
                            currentFunctionName!,
                            lineCount
                        );

                        components.push({
                            name: currentFunctionName!,
                            lineCount,
                            weather: this.determineWeatherFromMetrics(metrics),
                            startLine: currentFunctionStart,
                            metrics
                        });
                    }

                    inFunction = false;
                    currentFunctionStart = null;
                    currentFunctionName = null;
                    braceCount = 0;
                }
            }
        }

        const worstWeather = this.calculateWorstWeather(components);
        const result = {
            uri: document.uri.toString(),
            components,
            worstWeather
        };

        this.cache.set(document.uri.toString(), result);
        return result;
    }

    private determineWeatherFromMetrics(metrics: ComponentMetrics): WeatherType {
        const { lineCount, stateCount, effectCount, jsxTagCount, inlineFunctionCount } = metrics;

        // Disaster conditions
        if (lineCount >= 1000 ||
            effectCount >= 10 ||
            stateCount >= 15 ||
            jsxTagCount >= 150 ||
            inlineFunctionCount >= 10) {
            return WeatherType.Disaster;
        }

        // Storm conditions
        if (lineCount >= 300 ||
            effectCount >= 5 ||
            stateCount >= 8 ||
            jsxTagCount >= 100 ||
            inlineFunctionCount >= 6) {
            return WeatherType.Storm;
        }

        // Rainy conditions
        if (lineCount >= 150 ||
            stateCount >= 4 ||
            effectCount >= 3 ||
            jsxTagCount >= 40) {
            return WeatherType.Rainy;
        }

        // Cloudy conditions
        if (lineCount >= 80 ||
            stateCount >= 2 ||
            effectCount >= 1 ||
            jsxTagCount >= 20) {
            return WeatherType.Cloudy;
        }

        // Sunny - everything else
        return WeatherType.Sunny;
    }

    private calculateWorstWeather(components: ComponentWeather[]): WeatherType {
        if (components.length === 0) return WeatherType.Sunny; // Default to sunny if no components

        let worst = WeatherType.Sunny;
        const severity = {
            [WeatherType.Sunny]: 0,
            [WeatherType.Cloudy]: 1,
            [WeatherType.Rainy]: 2,
            [WeatherType.Storm]: 3,
            [WeatherType.Disaster]: 4
        };

        for (const comp of components) {
            if (severity[comp.weather] > severity[worst]) {
                worst = comp.weather;
            }
        }
        return worst;
    }
}
