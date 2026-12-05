{
    "name": "POS Offline Monitor",
    "version": "20.0.0.1.0",
    "category": "Sales/Point of Sale",
    "summary": "Central monitoring for POS connectivity and offline queues",
    "author": "FrontEnd07",
    "depends": ["point_of_sale"],
    "data": ["views/network.xml"],
    "assets": {
        "web.assets_backend": ["pos_offline_monitor/static/src/network.js", "pos_offline_monitor/static/src/network.xml", "pos_offline_monitor/static/src/network.scss"],
        "point_of_sale._assets_pos": ["pos_offline_monitor/static/src/heartbeat.js"],
    },
    "installable": True,
    "application": False,
    "license": "LGPL-3",
}

