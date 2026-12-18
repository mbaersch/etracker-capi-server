# etracker Conversion API (unofficial) – Server-side GTM Tag Template

An **unofficial** server-side Google Tag Manager tag template for [etracker Analytics](https://www.etracker.com/).
It sends orders, conversions and custom events from a client (e.g. GA4) to the documented
[etracker Conversion API](https://docs.etracker.com/api/conversion.html), as a companion of the etracker
tracking code in the browser.

**Page views and product events stay with the etracker tracking code.** In our tests, etracker reported page
views and eCommerce events (product views, basket) only if they came from its own code in the browser. Sent
from the server, they showed up in the real-time view at most, but never in the page and product reports,
also with the real IP address of the visitor. Orders, conversions and custom events of the Conversion API do
appear in the reports.

Leads can be confirmed or orders cancelled with the companion template
[etracker Lead to Sale Confirmation API (unofficial) – Server-side](https://github.com/mbaersch/etracker-leadsale-server).

This template is not affiliated with or supported by etracker.

[![Template Status](https://img.shields.io/badge/Community%20Template%20Gallery%20Status-published-green)](https://tagmanager.google.com/gallery/#/owners/mbaersch/templates/etracker-capi-server) ![Repo Size](https://img.shields.io/github/repo-size/mbaersch/etracker-capi-server) ![License](https://img.shields.io/github/license/mbaersch/etracker-capi-server)

## Setup

1. Import `template.tpl` in your server container under *Templates → Tag Templates → New → ⋮ → Import*.
2. Create a tag, enter the **account key** of your etracker code (`data-secure-code="..."`) and add a trigger
   for the events to send, e.g. all events of the GA4 client.

![etracker Conversion API tag settings](res/etracker-template.jpg)

## Actions

With *Action* set to *Automatic* (default), the event name decides what is sent:

| Event | etracker |
|---|---|
| `page_view` | not sent: page views are tracked by the etracker code |
| `purchase` | order (status *Sale* or *Lead*) |
| other GA4 ecommerce events (`view_item`, `add_to_cart`, `begin_checkout`, …) | custom event with the event name as category, unless *Send ecommerce events as custom events* is off |
| all other events | custom event with the event name as category |

Ecommerce events sent as custom events appear in the event reports, not in the product reports. A fixed
action (order, conversion or custom event) can be set instead, e.g. for a conversion from a backend event.

### Orders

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

Orders without `transaction_id` are not sent.

**Orders need a page view in the same visit.** In our tests, etracker reported orders only if the visit had a
page view of the etracker code in the browser, with the same visitor ID and IP address.

### Conversions and custom events

A *Conversion* has a name (default: event name) and a value (default: event parameter `value`).

*Custom events* are etracker events with category (default: event name), object, action and type. The page URL
(`page_location`) and *Areas* are added. etracker lists such URLs in the page report by URL, with 0 page views.

## Visitor ID and visits

etracker combines page views of the browser and the events of this tag into a visit by the visitor ID and the
IP address. The *Visitor ID*
setting decides where the ID comes from:

| Option | ID |
|---|---|
| etracker cookie, otherwise hashed client ID (default) | `_et_coid` cookie if available, else the hashed `client_id` of the event |
| etracker cookie only | `_et_coid` cookie, events without it are not sent |
| Hashed client ID | `client_id` of the event |
| Custom ID | any value, e.g. a user ID |

IDs that are not 32 hex characters, the format of etracker, are hashed with SHA-256 and cut to 32 characters.
The `_et_coid` cookie only exists if the etracker code runs in the browser with cookies (after consent). With it,
server events end up in the visit of the browser. Without the cookie, e.g. in cookieless mode, the hashed client
ID connects the events of the server tag.

With *Forward IP address and user agent* (default on), the tag sends `ip_override` / `user_agent` of the event
or the IP address and user agent of the request as `X-Forwarded-For` and `User-Agent`. etracker derives the
country and device from them. Without, all requests come from the server location and every IP address change
starts a new visit. `language` of the event is sent as `Accept-Language`.

## Debugging

The tag fails if etracker responds with a status other than 2xx, e.g. for a wrong account key. Skipped data
(`page_view`, no visitor ID, order without `transaction_id`, disabled ecommerce events) is not an error. All of this is
written to the console in preview mode, prefixed with `[etracker tag]`.

The Conversion API accepts unknown event types and fields without an error: check new setups in the etracker
real-time view and reports. Visits with bot user agents, e.g. `HeadlessChrome` of test tools, show up in the
real-time view but not in the reports.

## Permissions

| Permission | Scope |
|---|---|
| Reads event data | any |
| Reads cookies | `_et_coid` |
| Sends HTTP requests | `https://www.etracker.de/api/v6/tracking/events` |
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
