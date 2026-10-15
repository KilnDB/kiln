type Options = {
    title: string;
    message?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
};

export const dialog = $state<{
    open: boolean;
    options: Options;
    resolve: ((value: boolean) => void) | null;
}>({
    open: false,
    options: { title: "" },
    resolve: null,
});

export function confirmDialog(options: Options): Promise<boolean> {
    dialog.resolve?.(false);
    return new Promise((resolve) => {
        dialog.options = options;
        dialog.resolve = resolve;
        dialog.open = true;
    });
}

export function settle(result: boolean) {
    const resolve = dialog.resolve;
    dialog.open = false;
    dialog.resolve = null;
    resolve?.(result);
}