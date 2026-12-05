/** @odoo-module **/

import { Component, t, useProps } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";
import { usePos } from "@point_of_sale/app/hooks/pos_hook";
import { PaymentScreen } from "@point_of_sale/app/screens/payment_screen/payment_screen";

/** Full Odoo PaymentScreen hosted inside a reusable modal shell. */
export class RetailPaymentDialog extends Component {
    static template = "pos_retail_ui.RetailPaymentDialog";
    static components = { Dialog, PaymentScreen };
    props = useProps({
        close: t.function(),
        orderUuid: t.string(),
        title: t.string().optional("Оплата"),
    });

    setup() {
        this.pos = usePos();
    }

    get currentOrder() {
        return this.pos.models["pos.order"].getBy("uuid", this.props.orderUuid);
    }
}
