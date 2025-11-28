import * as vscode from 'vscode';
import { WeatherService } from './weatherService';
import { WeatherDecorationProvider } from './decorationProvider';
import { WeatherStatusBar } from './statusBar';

export function activate(context: vscode.ExtensionContext) {
    console.log('Code Weather is now active!');

    const weatherService = new WeatherService();
    const decorationProvider = new WeatherDecorationProvider(weatherService);
    const statusBar = new WeatherStatusBar(weatherService);

    // Register File Decoration Provider
    context.subscriptions.push(
        vscode.window.registerFileDecorationProvider(decorationProvider)
    );

    // Register Commands
    context.subscriptions.push(
        vscode.commands.registerCommand('code-weather.showReport', () => {
            statusBar.showReport(vscode.workspace.textDocuments);
        }),
        vscode.commands.registerCommand('code-weather.statusBarClick', () => {
            // Show quick pick menu with options
            statusBar.showQuickMenu();
        }),
        vscode.commands.registerCommand('code-weather.refreshAnalysis', () => {
            // Clear all caches and refresh
            weatherService.clearAllCache();
            decorationProvider.refresh();
            statusBar.update(vscode.workspace.textDocuments);
            vscode.window.showInformationMessage('Code Weather analysis refreshed!');
        }),
        vscode.commands.registerCommand('code-weather.showWorstComponents', async () => {
            await statusBar.showReport(vscode.workspace.textDocuments);
            // The report will auto-sort by worst components
        })
    );

    // Event Listeners
    const update = (doc: vscode.TextDocument) => {
        if (doc.uri.scheme !== 'file') return; // Only local files

        // Clear cache for this file to force re-analysis
        weatherService.clearCache(doc.uri);

        // Trigger decoration update
        decorationProvider.refresh(doc.uri);

        // Update status bar
        statusBar.update(vscode.workspace.textDocuments);
    };

    // Debounce helper
    let timeout: NodeJS.Timeout | undefined;
    const triggerUpdate = (doc: vscode.TextDocument) => {
        if (timeout) clearTimeout(timeout);
        timeout = setTimeout(() => update(doc), 800);
    };

    context.subscriptions.push(
        vscode.workspace.onDidOpenTextDocument(doc => {
            triggerUpdate(doc);
        }),
        vscode.workspace.onDidSaveTextDocument(doc => {
            triggerUpdate(doc);
        }),
        vscode.window.onDidChangeActiveTextEditor(editor => {
            if (editor) {
                // Update status bar to show current file info in tooltip
                statusBar.update(vscode.workspace.textDocuments);
            }
        }),
        // Also update when text changes? Prompt says "Analyze only on file save and file open"
        // But for better UX, maybe we should stick to the prompt strictly.
        // "Analyze only on file save and file open (use onDidSaveTextDocument + onDidOpenTextDocument)"
        // So I will NOT add onDidChangeTextDocument.
    );

    // Initial scan of open documents
    vscode.workspace.textDocuments.forEach(doc => {
        triggerUpdate(doc);
    });
}

export function deactivate() { }
