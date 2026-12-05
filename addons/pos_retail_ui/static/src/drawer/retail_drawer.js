/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { BurgerMenuDialog } from "@point_of_sale/app/components/navbar/burger_menu/burger_menu_dialog";
import { RetailAlertDialog } from "@pos_retail_ui/dialogs/retail_alert_dialog";

patch(BurgerMenuDialog.prototype, {
    openRetailSale() {
        this.props.close();
        this.pos.navigate("ProductScreen");
    },

    openRetailOrders() {
        this.props.close();
        this.pos.navigate("TicketScreen");
    },

    async closeRetailShift() {
        this.props.close();
        await this.pos.closeSession();
    },

    openRetailSettings() {
        this.props.close();
        window.location.assign("http://127.0.0.1:17861/setup");
    },

    switchRetailCashier() {
        this.props.close();
        this.pos.resetCashier();
        this.pos.accessRight.hasLoggedIn.set(false);
        this.pos.login = true;
        this.pos.navigate("LoginScreen");
    },

    runRetailSystemAction(action) {
        const label = action === "poweroff" ? "выключить кассу" : "перезагрузить кассу";
        this.dialog.add(RetailAlertDialog, {
            title: action === "poweroff" ? "Выключить кассу?" : "Перезагрузить кассу?",
            body: `Вы действительно хотите ${label}? Незавершённые действия могут быть потеряны.`,
            confirmLabel: action === "poweroff" ? "Выключить" : "Перезагрузить",
            cancelLabel: "Отмена",
            variant: action === "poweroff" ? "danger" : "warning",
            onConfirm: async () => {
                const response = await fetch(`/v1/system/${action}`, { method: "POST" });
                if (!response.ok) {
                    throw new Error("Системная команда недоступна. Проверьте Go-агент.");
                }
                this.props.close();
            },
        });
    },
});
