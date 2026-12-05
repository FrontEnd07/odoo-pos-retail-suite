from odoo import api, fields, models
from odoo.exceptions import AccessError
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo


class RegisterNetwork(models.Model):
    _inherit = 'pos.config'

    retail_last_seen = fields.Datetime(readonly=True)
    retail_queue_count = fields.Integer(readonly=True)

    def retail_heartbeat(self, pending=0):
        self.ensure_one()
        self.check_access('read')
        if not self.env.user.has_group('point_of_sale.group_pos_user'):
            raise AccessError('POS access required')
        self.sudo().write({'retail_last_seen': fields.Datetime.now(), 'retail_queue_count': max(0, min(int(pending), 1000000))})
        return True

    @api.model
    def retail_network_snapshot(self, period='today', date_from=None, date_to=None):
        if not self.env.user.has_group('point_of_sale.group_pos_user'):
            raise AccessError('POS access required')
        now = fields.Datetime.now()
        result = []
        configs = self.search([])
        zone = ZoneInfo(self.env.user.tz or 'UTC')
        today = datetime.now(zone).date()
        start = today
        if period == 'week':
            start = today - timedelta(days=today.weekday())
        elif period == 'month':
            start = today.replace(day=1)
        elif period == 'custom':
            start = fields.Date.to_date(date_from)
        end = fields.Date.to_date(date_to) if period == 'custom' else today
        if not start or not end or start > end:
            raise ValueError('Укажите корректный период')
        lower = datetime.combine(start, time.min, zone).astimezone(ZoneInfo('UTC')).replace(tzinfo=None)
        upper = datetime.combine(end + timedelta(days=1), time.min, zone).astimezone(ZoneInfo('UTC')).replace(tzinfo=None)
        base_domain = [('config_id', 'in', configs.ids), ('state', 'in', ['paid', 'done', 'invoiced'])]
        totals = self.env['pos.order']._read_group(base_domain + [('date_order', '>=', lower), ('date_order', '<', upper)], ['currency_id'], ['__count', 'amount_total:sum'])
        counters = {config.id: count for config, count in self.env['pos.order']._read_group(base_domain, ['config_id'], ['__count'])}
        grouped = self.env['pos.order']._read_group([
            ('config_id', 'in', configs.ids), ('state', 'in', ['paid', 'done', 'invoiced'])
        ], ['config_id'], ['id:max'])
        orders = self.env['pos.order'].browse([order_id for _, order_id in grouped if order_id])
        latest = {order.config_id.id: order for order in orders}
        for config in configs:
            last = latest.get(config.id, self.env['pos.order'])
            age = (now - config.retail_last_seen).total_seconds() if config.retail_last_seen else None
            result.append({'id': config.id, 'name': config.name, 'online': age is not None and age < 35,
                           'seen': fields.Datetime.to_string(config.retail_last_seen) if config.retail_last_seen else False,
                           'pending': config.retail_queue_count, 'last_order': last.id or 0,
                           'receipt_count': counters.get(config.id, 0),
                           'amount': last.amount_total if last else 0,
                           'currency': config.currency_id.symbol, 'session': config.current_session_id.name or 'Смена закрыта'})
        return {'registers': result, 'server_time': fields.Datetime.to_string(now), 'receipt_count': sum(count for _, count, _ in totals),
                'totals': [{'currency': currency.name, 'amount': amount} for currency, _, amount in totals],
                'period_label': f'{start:%d.%m.%Y} — {end:%d.%m.%Y}'}
