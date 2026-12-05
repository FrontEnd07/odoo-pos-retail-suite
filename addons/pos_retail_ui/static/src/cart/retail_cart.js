/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { _t } from "@web/core/l10n/translation";
import { Orderline } from "@point_of_sale/app/components/orderline/orderline";
import { OrderSummary } from "@point_of_sale/app/screens/product_screen/order_summary/order_summary";
import { ProductScreen } from "@point_of_sale/app/screens/product_screen/product_screen";
import {
    BACKSPACE,
    DEFAULT_LAST_ROW,
    SWITCHSIGN,
    getButtons,
} from "@point_of_sale/app/components/numpad/numpad";
import { RetailLineEditorDialog } from "@pos_retail_ui/dialogs/retail_line_editor_dialog";

patch(ProductScreen.prototype, {
    hasRetailPayableLines() {
        return Boolean(
            this.currentOrder?.getOrderlines().some((line) => line.getQuantity() !== 0)
        );
    },
});

patch(OrderSummary.prototype, {
    clickLine(event, orderline) {
        event.stopPropagation();
        this.numberBuffer.reset();

        if (!orderline.isSelected()) {
            this.pos.selectOrderLine(this.currentOrder, orderline);
        }

        // Row taps only select the product. The editor opens exclusively from
        // its dedicated button, preventing accidental dialogs while scrolling.
        if (!event.retailOpenEditor) {
            return;
        }

        const availableModes = this.getRetailNumpadButtons().filter(
            (button) =>
                ["quantity", "discount", "price"].includes(button.value) &&
                !button.disabled
        );
        if (!availableModes.some((button) => button.value === this.pos.numpadMode)) {
            this.pos.numpadMode = availableModes[0]?.value || "quantity";
        }

        this.dialog.add(RetailLineEditorDialog, {
            productName: orderline.product_id?.display_name || "",
            getButtons: () => this.getRetailNumpadButtons(),
            getMode: () => this.pos.numpadMode,
            getCurrentValue: () => this.getRetailCurrentValue(),
            onMode: (mode) => {
                this.pos.numpadMode = mode;
            },
            onValue: (value) => this.applyRetailEditorValue(orderline, value),
            onRemove: () => orderline.order_id?.removeOrderline(orderline),
            onClose: () => this.finalizeRetailLineEdit(orderline),
        });
    },

    finalizeRetailLineEdit(orderline) {
        if (
            orderline?.order_id &&
            Math.abs(orderline.getQuantity()) < Number.EPSILON
        ) {
            orderline.order_id.removeOrderline(orderline);
        }
    },

    getRetailCurrentValue() {
        const line = this.currentOrder?.getSelectedOrderline();
        if (!line) {
            return "0";
        }
        if (this.pos.numpadMode === "discount") {
            return `${line.getDiscount()} %`;
        }
        if (this.pos.numpadMode === "price") {
            return line.currencyDisplayPriceUnit;
        }
        const quantity = line.getQuantityStr();
        return quantity.unitPart +
            (quantity.decimalPart ? `${quantity.decimalPoint}${quantity.decimalPart}` : "");
    },

    async applyRetailEditorValue(orderline, value) {
        if (!orderline?.order_id) {
            return;
        }
        const parsedValue = Number(String(value).replace(",", "."));
        if (!Number.isFinite(parsedValue)) {
            return;
        }

        if (this.pos.numpadMode === "discount") {
            await this.pos.setDiscountFromUI(orderline, parsedValue);
            return;
        }
        if (this.pos.numpadMode === "price") {
            await this.setLinePrice(orderline, parsedValue);
            return;
        }
        orderline.setQuantity(parsedValue, Boolean(orderline.combo_line_ids?.length));
    },

    getRetailNumpadButtons() {
        const colorClassMap = {
            [this.env.services.localization.decimalPoint]: "o_colorlist_item_numpad_color_6",
            Backspace: "o_colorlist_item_numpad_color_1",
            "-": "o_colorlist_item_numpad_color_3",
        };
        const order = this.currentOrder;
        const defaultLastRowValues = new Set([
            ...DEFAULT_LAST_ROW.map((button) => button.value),
            BACKSPACE.value,
        ]);

        return getButtons(DEFAULT_LAST_ROW, [
            {
                value: "quantity",
                text: _t("Qty"),
                disabled:
                    order?.getSelectedOrderline()?.isServiceFeeLine() &&
                    order?.preset_id?.service_fee_type === "percent",
            },
            {
                value: "discount",
                text: _t("%"),
                disabled:
                    this.pos.accessRight.disableLinediscount ||
                    order?.getSelectedOrderline()?.isServiceFeeLine(),
            },
            {
                value: "price",
                text: _t("Price"),
                disabled:
                    this.pos.accessRight.disablePriceButton ||
                    order?.getSelectedOrderline()?.isPartOfCombo(),
            },
            {
                ...BACKSPACE,
                disabled:
                    this.pos.accessRight.disableBackSpaceButton &&
                    !order?.getSelectedOrderline()?.isDirty(),
            },
        ]).map((button) => ({
            ...button,
            disabled:
                button.disabled ||
                (button.value === SWITCHSIGN.value && !this.pos.accessRight.canSwitchSign),
            class: `
                ${defaultLastRowValues.has(button.value) ? "" : ""}
                ${colorClassMap[button.value] || ""}
                ${this.pos.numpadMode === button.value ? "active" : ""}
            `,
        }));
    },

});

patch(Orderline.prototype, {
    openRetailLineEditor(event) {
        event.stopPropagation();
        event.retailOpenEditor = true;
        this.props.onClick(event);
    },

    changeRetailQuantity(event, delta) {
        event?.stopPropagation();
        const line = this.line;
        const order = line?.order_id;
        if (!order || line.combo_parent_id) {
            return;
        }

        const nextQuantity = line.getQuantity() + delta;
        if (nextQuantity <= 0) {
            order.removeOrderline(line);
            return;
        }

        line.setQuantity(nextQuantity);
        order.selectOrderline(line);
    },

    removeRetailLine(event) {
        event?.stopPropagation();
        const line = this.line;
        if (line?.order_id && !line.combo_parent_id) {
            line.order_id.removeOrderline(line);
        }
    },
});
