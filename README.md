# etracker (unofficial) – Server-side GTM Tag Template

An **unofficial** server-side Google Tag Manager tag template for [etracker Analytics](https://www.etracker.com/).
It sends page views, orders, eCommerce events, conversions and custom events from a client (e.g. GA4) to
etracker, without the etracker code in the browser or in addition to it.

Orders, eCommerce events, conversions and custom events use the documented
[etracker Conversion API](https://docs.etracker.com/api/conversion.html). etracker offers no documented server
API for page views: the tag sends them with the request of the etracker tracking code (`cntcc`). This works, but
etracker may change it at any time.

Leads can be confirmed or orders cancelled with the companion template
[etracker Lead to Sale (unofficial) – Server-side](https://github.com/mbaersch/etracker-leadsale-server).

This template is not affiliated with or supported by etracker.

## Setup

1. Import `template.tpl` in your server container under *Templates → Tag Templates → New → ⋮ → Import*.
2. Create a tag, enter the **account key** of your etracker code (`data-secure-code="..."`) and add a trigger
   for the events to send, e.g. all events of the GA4 client.

## Actions

With *Action* set to *Automatic* (default), the event name decides what is sent:

| Event | etracker |
|---|---|
| `page_view` | page view |
| `purchase` | order (status *Sale* or *Lead*) |
| `view_item` | eCommerce event `viewProduct` (first item) |
| `view_item_list` | eCommerce event `viewProductList`, only with *Send product list views* |
| `add_to_cart` | eCommerce event `insertToBasket` (first item) |
| `remove_from_cart` | eCommerce event `removeFromBasket` (first item) |
| `add_to_wishlist` | eCommerce event `insertToWatchlist` (first item) |
| all other events | custom event with the event name as category |

The eCommerce mapping follows the GA4 grabber of the etracker code. A fixed action (page view, order,
eCommerce event, conversion or custom event) can be set instead, e.g. for a conversion from a backend event.

### Page views

| Event data | etracker |
|---|---|
| `page_title`, else path of `page_location` | page name (or path, full URL or a custom name) |
| *Areas* | areas, e.g. `Shop/Products` |
| `page_location` | URL, campaign parameters |
| `page_referrer` | referrer |

### Orders and eCommerce events

| Event data | etracker |
|---|---|
| `transaction_id` | order number and basket ID |
| `value` | order price |
| `currency`, else *Default currency* | currency |
| `coupon`, else first `coupon` of `items` | coupon of the order (each product keeps its own coupon) |
| `shipping_tier` | delivery conditions |
| `payment_type` | payment conditions |
| *Customer group* | customer group |
| `items` | products: `item_id`, `item_name`, `item_category` to `item_category4`, `item_variant`, `price` + `discount` as price, `discount`, `coupon`, `quantity` |

Orders without `transaction_id` and eCommerce events without `items` are not sent.

**Orders need a page view in the same visit.** In our tests, etracker reported orders only if the visit had a
page view: with the same visitor ID and IP address, page views from this tag or from the etracker code in the
browser.

### Conversions and custom events

A *Conversion* has a name (default: event name) and a value (default: event parameter `value`).

*Custom events* are etracker events with category (default: event name), object, action and type. The page URL
and *Areas* are added.

## Visitor ID and visits

etracker combines page views and events into a visit by the visitor ID and the IP address. The *Visitor ID*
setting decides where the ID comes from:

| Option | ID |
|---|---|
| etracker cookie, otherwise hashed client ID (default) | `_et_coid` cookie if available, else the hashed `client_id` of the event |
| etracker cookie only | `_et_coid` cookie, events without it are not sent |
| Hashed client ID | `client_id` of the event |
| Custom ID | any value, e.g. a user ID |

IDs that are not 32 hex characters, the format of etracker, are hashed with SHA-256 and cut to 32 characters.
The `_et_coid` cookie only exists if the etracker code runs in the browser with cookies (after consent). With it,
server events end up in the visit of the browser. Without the etracker code or in cookieless mode, the hashed
client ID connects all page views and events of the server tag.

With *Forward IP address and user agent* (default on), the tag sends `ip_override` / `user_agent` of the event
or the IP address and user agent of the request as `X-Forwarded-For` and `User-Agent`. etracker derives the
country and device from them. Without, all requests come from the server location and every IP address change
starts a new visit. `language` of the event is sent as `Accept-Language`.

## Debugging

The tag fails if etracker responds with a status other than 2xx, e.g. for a wrong account key. Skipped data
(no visitor ID, order without `transaction_id`, eCommerce event without items) is not an error. All of this is
written to the console in preview mode, prefixed with `[etracker tag]`.

The Conversion API accepts unknown event types and fields without an error: check new setups in the etracker
real-time view and reports. Visits with bot user agents, e.g. `HeadlessChrome` of test tools, show up in the
real-time view but not in the reports.

## Permissions

| Permission | Scope |
|---|---|
| Reads event data | any |
| Reads cookies | `_et_coid` |
| Sends HTTP requests | `https://www.etracker.de/cntcc*`, `https://www.etracker.de/api/v6/tracking/events` |
| Reads request | Headers `user-agent`, `forwarded`, `x-forwarded-for` and the remote address, only if the event has no `user_agent` / `ip_override` |
| Logs to console | debug mode only |

## Development

The tests in the `___TESTS___` section of `template.tpl` run in the GTM template editor (*Tests → Run
tests*). For quick local checks of the template logic there is a Node runner with a minimal emulation of
the sandbox APIs:

```bash
node res/run-tests.js            # VERBOSE=1 also prints the logToConsole output
```

It does not replace the test run in GTM: the real sandbox, permissions and API behavior are only checked
there.

## License

[Apache License 2.0](LICENSE)
