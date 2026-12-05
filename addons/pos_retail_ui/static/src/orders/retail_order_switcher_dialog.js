/** @odoo-module **/

import { Component, t, useProps } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";
import { useService } from "@web/core/utils/hooks";
import { usePos } from "@point_of_sale/app/hooks/pos_hook";
import { RetailAlertDialog } from "@pos_retail_ui/dialogs/retail_alert_dialog";

export class RetailOrderSwitcherDialog extends Component {
    static template = "pos_retail_ui.RetailOrderSwitcherDialog";
    static components = { Dialog };
    props = useProps({
        close: t.function(),
    });

    setup() {
        this.pos = usePos();
        this.dialog = useService("dialog");
    }

    get openOrders() {
        return this.pos
            .getOpenOrders()
            .filter((order) => !order.finalized && !order.table_id)
            .toSorted((a, b) => a.getName().localeCompare(b.getName()));
    }

    isCurrentOrder(order) {
        return this.pos.getOrder()?.uuid === order.uuid;
    }

    selectOrder(order) {
        this.pos.setOrder(order);
        this.props.close();
        const screen = order.getScreenData();
        this.pos.navigate(screen?.name || "ProductScreen", {
            ...(screen?.props || {}),
            orderUuid: order.uuid,
        });
    }

    createOrder() {
        const order = this.pos.addNewOrder();
        this.pos.setOrder(order);
        this.props.close();
        this.pos.navigate("ProductScreen", { orderUuid: order.uuid });
    }

    requestDelete(order, event) {
        event.stopPropagation();
        this.dialog.add(RetailAlertDialog, {
            title: `Удалить заказ ${order.getName()}?`,
            body: order.totalItemQuantity
                ? "Все товары в этом неоплаченном заказе будут удалены."
                : "Пустой неоплаченный заказ будет удалён.",
            confirmLabel: "Удалить",
            cancelLabel: "Отмена",
            variant: "danger",
            onConfirm: () => this.deleteOrder(order),
        });
    }

    async deleteOrder(order) {
        if (!order || order.finalized) {
            throw new Error("Оплаченный заказ удалить нельзя.");
        }

        const wasCurrent = this.isCurrentOrder(order);
        const deleted = await this.pos.deleteOrders([order]);
        if (!deleted) {
            return false;
        }

        if (wasCurrent) {
            const replacement = this.openOrders[0] || this.pos.addNewOrder();
            this.pos.setOrder(replacement);
            const screen = replacement.getScreenData();
            this.pos.navigate(screen?.name || "ProductScreen", {
                ...(screen?.props || {}),
                orderUuid: replacement.uuid,
            });
        }
    }
}
