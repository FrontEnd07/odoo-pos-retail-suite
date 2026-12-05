/** @odoo-module **/

import { onMounted, onPatched, onWillUnmount } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { Navbar } from "@point_of_sale/app/components/navbar/navbar";
import { CategorySelector } from "@point_of_sale/app/components/category_selector/category_selector";
import { RetailOrderSwitcherDialog } from "@pos_retail_ui/orders/retail_order_switcher_dialog";
import { RetailAlertDialog } from "@pos_retail_ui/dialogs/retail_alert_dialog";

Navbar.components = { ...Navbar.components, CategorySelector };

patch(Navbar.prototype, {
    setup() {
        super.setup(...arguments);
        this.state.retailNow = new Date();
        this.state.retailScannerSeen = false;
        this.retailClockTimer = null;
        this.retailScannerActivityHandler = () => {
            this.state.retailScannerSeen = true;
        };
        onMounted(() => {
            this.retailClockTimer = setInterval(() => {
                this.state.retailNow = new Date();
            }, 1000);
            window.addEventListener("retail-barcode-scanned", this.retailScannerActivityHandler);
        });
        onWillUnmount(() => {
            clearInterval(this.retailClockTimer);
            window.removeEventListener(
                "retail-barcode-scanned",
                this.retailScannerActivityHandler
            );
        });
    },

    get retailHeaderTime() {
        return this.state.retailNow.toLocaleTimeString("ru-RU", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
        });
    },

    get retailHeaderRegisterNumber() {
        return this.pos.config.id;
    },

    get retailHeaderCashierName() {
        return (
            this.pos.accessRight.cashier?.name ||
            this.pos.accessRight.loggedCashier?.name ||
            ""
        );
    },

    get retailHeaderPendingCount() {
        if(this.pos.retailAgentSync?.active){
            return this.pos.retailAgentSync.pending ?? 0;
        }
        const pending = Object.values(this.pos.pendingOrder || {}).reduce(
            (total, orders) => total + (orders?.size || 0),
            0
        );
        return pending + (this.pos.syncingOrders?.size || 0);
    },

    get retailHeaderOnline() {
        return navigator.onLine && !this.pos.data?.network?.offline;
    },

    get retailHeaderPrinterReady() {
        const printers = [
            ...(this.pos.config.receipt_printer_ids || []),
            ...(this.pos.config.preparation_printer_ids || []),
        ];
        return printers.some((printer) => Boolean(printer?._instance));
    },

    get retailHeaderStatus() {
        if(this.pos.retailAgentSync?.active&&this.pos.retailAgentSync.error){return {level:'error',label:'Проверьте связь с агентом'};}
        if(this.pos.retailAgentSync?.active&&this.pos.retailAgentSync.pending===null){return {level:'warning',label:'Проверка синхронизации'};}
        if (!this.retailHeaderOnline) {
            return { level: "error", label: "Нет связи с сервером" };
        }
        if (this.retailHeaderPendingCount) {
            return { level: "warning", label: "Ожидается синхронизация" };
        }
        return { level: "ready", label: "Касса готова" };
    },

    openRetailSearch() {
        this.openProductSearchKeyboard();
    },

    get retailOpenOrderCount() {
        return this.pos.getOpenOrders().filter((order) => !order.finalized && !order.table_id).length;
    },

    openRetailOrderSwitcher() {
        this.dialog.add(RetailOrderSwitcherDialog);
    },

    openRetailTechnicalInfo() {
        const cashier = this.retailHeaderCashierName || "Не выбран";
        const connection = this.retailHeaderOnline ? "доступен" : "нет связи";
        const synchronization = this.retailHeaderPendingCount
            ? `${this.retailHeaderPendingCount} в очереди`
            : "завершена";
        const printer = this.retailHeaderPrinterReady ? "подключён" : "не подключён";
        const scanner = this.state.retailScannerSeen ? "активен" : "не проверен";

        this.dialog.add(RetailAlertDialog, {
            title: "Техническая информация",
            body: [
                `Касса: ${this.pos.config.name || `№${this.retailHeaderRegisterNumber}`}`,
                `Кассир: ${cashier}`,
                `Сервер: ${connection}`,
                `Синхронизация: ${synchronization}`,
                `Принтер: ${printer}`,
                `Сканер: ${scanner}`,
            ].join("\n"),
            confirmLabel: "Закрыть",
            showCancel: false,
            variant: "info",
        });
    },

    async printRetailSaleDetails() {
        await this.pos.ticketPrinter.printSaleDetailsReceipt();
    },
});

patch(CategorySelector.prototype, {
    setup() {
        super.setup(...arguments);
        this.retailSwiper = null;

        onMounted(() => this.mountRetailCategorySwiper());
        onPatched(() => this.updateRetailCategorySwiper());
        onWillUnmount(() => {
            this.retailSwiper?.destroy(true, false);
            this.retailSwiper = null;
        });
    },

    mountRetailCategorySwiper() {
        const SwiperClass = window.Swiper;
        const element = document.querySelector(".retail-category-swiper");
        const carousel = element?.closest(".retail-category-carousel");
        if (!SwiperClass || !element || this.retailSwiper) {
            return;
        }
        this.retailSwiper = new SwiperClass(element, {
            slidesPerView: "auto",
            spaceBetween: 0,
            speed: 260,
            grabCursor: true,
            watchOverflow: true,
            observer: true,
            observeParents: true,
            resistance: false,
            touchReleaseOnEdges: true,
            freeMode: {
                enabled: true,
                momentum: true,
                momentumRatio: 1,
                momentumVelocityRatio: 1.15,
                momentumBounce: false,
                sticky: false,
            },
            mousewheel: {
                forceToAxis: true,
                releaseOnEdges: true,
                sensitivity: 1,
            },
            navigation: {
                prevEl: carousel?.querySelector(".retail-category-carousel__arrow--previous"),
                nextEl: carousel?.querySelector(".retail-category-carousel__arrow--next"),
            },
        });
        this.showRetailActiveCategory();
    },

    updateRetailCategorySwiper() {
        if (!this.retailSwiper) {
            this.mountRetailCategorySwiper();
            return;
        }
        requestAnimationFrame(() => {
            if (!this.retailSwiper || this.retailSwiper.destroyed) {
                return;
            }
            this.retailSwiper.update();
            this.showRetailActiveCategory();
        });
    },

    showRetailActiveCategory() {
        if (!this.retailSwiper || this.retailSwiper.destroyed) {
            return;
        }
        const activeSlide = this.retailSwiper.el.querySelector(".swiper-slide.is-active");
        const activeIndex = activeSlide
            ? Array.from(this.retailSwiper.slides).indexOf(activeSlide)
            : 0;
        if (activeIndex >= 0) {
            this.retailSwiper.slideTo(activeIndex, 260);
        }
    },

    openRetailSale() {
        this.pos.setSelectedCategory(null);
        this.pos.navigate("ProductScreen");
    },

    openRetailCategory(categoryId) {
        this.pos.setSelectedCategory(categoryId);
        this.pos.navigate("ProductScreen");
    },
});
