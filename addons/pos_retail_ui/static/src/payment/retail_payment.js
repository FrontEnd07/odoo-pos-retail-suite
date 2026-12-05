/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { ProductScreen } from "@point_of_sale/app/screens/product_screen/product_screen";
import { PaymentScreen } from "@point_of_sale/app/screens/payment_screen/payment_screen";

patch(PaymentScreen.prototype, {
    get displayedPaymentMethods() {
        return super.displayedPaymentMethods.filter(
            (paymentMethod) => paymentMethod.isProvider || paymentMethod.type !== "pay_later"
        );
    },
});

patch(ProductScreen.prototype, {
    openRetailPaymentScreen() {
        if (
            !this.currentOrder ||
            this.currentOrder.isEmpty() ||
            !this.currentOrder.getOrderlines().some((line) => line.getQuantity() !== 0)
        ) {
            return;
        }
        this.pos.navigate("PaymentScreen", {
            orderUuid: this.currentOrder.uuid,
        });
    },
});
