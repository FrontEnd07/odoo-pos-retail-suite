/** @odoo-module **/

import { Component, proxy, t, useProps } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";

/**
 * Reusable POS alert/confirmation dialog.
 *
 * Add it through the dialog service:
 *   this.dialog.add(RetailAlertDialog, { title, body, onConfirm });
 */
export class RetailAlertDialog extends Component {
    static template = "pos_retail_ui.RetailAlertDialog";
    static components = { Dialog };
    props = useProps({
        close: t.function(),
        title: t.string().optional("Подтвердите действие"),
        body: t.string().optional(""),
        confirmLabel: t.string().optional("Подтвердить"),
        cancelLabel: t.string().optional("Отмена"),
        variant: t.selection(["warning", "danger", "info"]).optional("warning"),
        showCancel: t.boolean().optional(true),
        onConfirm: t.function().optional(),
    });

    setup() {
        this.state = proxy({ busy: false, error: "" });
    }

    async confirm() {
        if (this.state.busy) {
            return;
        }
        this.state.busy = true;
        this.state.error = "";
        try {
            const result = await this.props.onConfirm?.();
            if (result !== false) {
                this.props.close();
            }
        } catch (error) {
            this.state.error = error?.message || "Не удалось выполнить действие.";
        } finally {
            this.state.busy = false;
        }
    }
}
