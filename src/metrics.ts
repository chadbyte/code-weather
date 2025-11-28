import * as vscode from 'vscode';

export interface ComponentMetrics {
    componentName: string;
    lineCount: number;
    stateCount: number;        // useState + useReducer
    effectCount: number;        // useEffect
    jsxTagCount: number;        // JSX tags
    inlineFunctionCount: number; // inline arrow functions in JSX
    hasHighJsxDensity: boolean; // any line with 3+ JSX tags
}

export class MetricsCalculator {
    // Regex patterns
    private readonly stateRegex = /useState\s*\(|useReducer\s*\(/g;
    private readonly effectRegex = /useEffect\s*\(/g;
    private readonly jsxTagRegex = /<[A-Za-z][A-Za-z0-9]*\b/g;
    private readonly inlineFunctionRegex = /=\s*\([^)]*\)\s*=>/g;

    public calculateMetrics(functionBody: string, componentName: string, lineCount: number): ComponentMetrics {
        // Count useState + useReducer
        const stateMatches = functionBody.match(this.stateRegex);
        const stateCount = stateMatches ? stateMatches.length : 0;

        // Count useEffect
        const effectMatches = functionBody.match(this.effectRegex);
        const effectCount = effectMatches ? effectMatches.length : 0;

        // Count JSX tags
        const jsxMatches = functionBody.match(this.jsxTagRegex);
        const jsxTagCount = jsxMatches ? jsxMatches.length : 0;

        // Count inline functions
        const inlineFuncMatches = functionBody.match(this.inlineFunctionRegex);
        const inlineFunctionCount = inlineFuncMatches ? inlineFuncMatches.length : 0;

        // Check for high JSX density (3+ tags on a single line)
        const lines = functionBody.split('\n');
        let hasHighJsxDensity = false;
        for (const line of lines) {
            const tagsInLine = line.match(this.jsxTagRegex);
            if (tagsInLine && tagsInLine.length >= 3) {
                hasHighJsxDensity = true;
                break;
            }
        }

        return {
            componentName,
            lineCount,
            stateCount,
            effectCount,
            jsxTagCount,
            inlineFunctionCount,
            hasHighJsxDensity
        };
    }
}
