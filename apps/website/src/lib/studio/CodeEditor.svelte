<script lang="ts">
    import { onMount } from "svelte";
    import { EditorView, basicSetup } from "codemirror";
    import { Compartment, EditorState, Prec } from "@codemirror/state";
    import { keymap } from "@codemirror/view";
    import { sql, PostgreSQL, SQLite } from "@codemirror/lang-sql";
    import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
    import { tags as tg } from "@lezer/highlight";
    import type { SqlType, TableInfo } from "./sql";

    let {
        initial = "",
        dialect,
        tables,
        onchange,
        onrun,
        oncursor,
    }: {
        initial?: string;
        dialect: SqlType;
        tables: TableInfo[];
        onchange?: (value: string) => void;
        onrun?: (text: string) => void;
        oncursor?: (line: number, col: number) => void;
    } = $props();

    const MONO = 'ui-monospace, "Cascadia Code", "Fira Code", Menlo, Consolas, monospace';

    const theme = EditorView.theme(
        {
            "&": { height: "100%", backgroundColor: "#1e1e1e", color: "#d4d4d4", fontSize: "13px" },
            "&.cm-focused": { outline: "none" },
            ".cm-scroller": { fontFamily: MONO, lineHeight: "1.65", overflow: "auto" },
            ".cm-content": { caretColor: "#aeafad", padding: "8px 0" },
            ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#aeafad" },
            "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection": {
                backgroundColor: "#264f78",
            },
            ".cm-gutters": { backgroundColor: "#1e1e1e", color: "#858585", border: "none" },
            ".cm-activeLine": { backgroundColor: "#ffffff0a" },
            ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#c6c6c6" },
            ".cm-matchingBracket": { backgroundColor: "#ffffff1a", outline: "1px solid #888" },
            ".cm-tooltip": { backgroundColor: "#252526", border: "1px solid #454545", color: "#cccccc" },
            ".cm-tooltip-autocomplete ul": { fontFamily: MONO, fontSize: "12.5px" },
            ".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: "#04395e", color: "#ffffff" },
            ".cm-panels": { backgroundColor: "#252526", color: "#cccccc" },
            ".cm-searchMatch": { backgroundColor: "#515c6a" },
        },
        { dark: true },
    );

    const highlight = HighlightStyle.define([
        { tag: [tg.keyword, tg.operatorKeyword, tg.modifier], color: "#569cd6" },
        { tag: [tg.string, tg.special(tg.string)], color: "#ce9178" },
        { tag: [tg.number, tg.bool, tg.null], color: "#b5cea8" },
        { tag: [tg.lineComment, tg.blockComment], color: "#6a9955", fontStyle: "italic" },
        { tag: [tg.typeName], color: "#4ec9b0" },
        { tag: [tg.standard(tg.name)], color: "#dcdcaa" },
        { tag: [tg.name, tg.variableName], color: "#9cdcfe" },
        { tag: [tg.operator, tg.punctuation], color: "#d4d4d4" },
    ]);

    let host: HTMLDivElement;
    let view: EditorView | undefined;
    const language = new Compartment();

    /* table and column names feed the autocomplete */
    const languageExt = () =>
        sql({
            dialect: dialect === "postgres" ? PostgreSQL : SQLite,
            upperCaseKeywords: true,
            schema: Object.fromEntries(tables.map((t) => [t.name, t.columns.map((c) => c.name)])),
        });

    function runNow() {
        if (!view) return;
        const sel = view.state.selection.main;
        const text = sel.empty ? view.state.doc.toString() : view.state.sliceDoc(sel.from, sel.to);
        onrun?.(text);
    }

    export function run() {
        runNow();
    }

    onMount(() => {
        view = new EditorView({
            parent: host,
            state: EditorState.create({
                doc: initial,
                extensions: [
                    basicSetup,
                    language.of(languageExt()),
                    theme,
                    syntaxHighlighting(highlight),
                    Prec.highest(
                        keymap.of([
                            {
                                key: "Mod-Enter",
                                run: () => {
                                    runNow();
                                    return true;
                                },
                            },
                        ]),
                    ),
                    EditorView.updateListener.of((u) => {
                        if (u.docChanged) onchange?.(u.state.doc.toString());
                        if (u.docChanged || u.selectionSet) {
                            const head = u.state.selection.main.head;
                            const line = u.state.doc.lineAt(head);
                            oncursor?.(line.number, head - line.from + 1);
                        }
                    }),
                ],
            }),
        });
        view.focus();
        return () => view?.destroy();
    });

    $effect(() => {
        const ext = languageExt();
        view?.dispatch({ effects: language.reconfigure(ext) });
    });
</script>

<div class="host" bind:this={host}></div>

<style>
    .host {
        height: 100%;
        overflow: hidden;
    }
</style>