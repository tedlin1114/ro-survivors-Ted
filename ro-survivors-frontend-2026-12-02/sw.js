// generado por game/pwa-plugin.ts: no editar a mano
// SHELL, ASSETS, RELEASE y PRECACHE se rellenan al servir o publicar el juego (scripts/precache.py): no guardes aquí sus valores
const SHELL = 'ro-shell-53b6eba29861';
const ASSETS = 'ro-assets-d4ee0f53f2aa';
const FONTS = 'ro-fonts';
// versión de release.json: la página solo avisa al jugador cuando cambia
const RELEASE = "1.6.0";
const PRECACHE = JSON.parse(atob('W1siYXBwLWljb25zL2FwcC1yby0xOTIucG5nIiwzMDk5NF0sWyJhcHAtaWNvbnMvYXBwLXJvLTUxMi5wbmciLDEzNzY1NF0sWyJhcHAtaWNvbnMvYXBwLXJvLWFwcGxlLTE4MC5wbmciLDI0NTkxXSxbImFwcC1pY29ucy9hcHAtcm8tbWFza2FibGUtNTEyLnBuZyIsMTA4MDc3XSxbImFwcC1pY29ucy9mYXZpY29uLXJvLTY0LnBuZyIsNTAwOV0sWyJhcHAtbWFuaWZlc3QuanNvbiIsNjY1XSxbImJ1aWxkL0JpdG1hcEZvbnQtQjJNSXE1Nk4uanMiLDEzMzY0XSxbImJ1aWxkL0NhbnZhc1Bvb2wtYkxxRFdiVXEuanMiLDc4NjJdLFsiYnVpbGQvQ2FudmFzUmVuZGVyZXItQ1Z0SG1pNlkuanMiLDE4ODI3XSxbImJ1aWxkL0ZpbHRlci1DZGdIWVUwei5qcyIsMTEzMV0sWyJidWlsZC9SZW5kZXJUYXJnZXRTeXN0ZW0tREZ2aHA1ZHQuanMiLDU0MjI0XSxbImJ1aWxkL1RleHRTdHlsZS1DSzlNSzd2Ty5qcyIsMjIxNTJdLFsiYnVpbGQvV2ViR0xSZW5kZXJlci1EamFaVlBqTS5qcyIsNzQxODldLFsiYnVpbGQvV2ViR1BVUmVuZGVyZXItRGt3d2tWX1MuanMiLDU2Nzc2XSxbImJ1aWxkL2Jyb3dzZXJBbGwtMVFRc2lBekcuanMiLDQ0NDU1XSxbImJ1aWxkL2dldFBvMlRleHR1cmVGcm9tU291cmNlLUJpSHcwNWJrLmpzIiw3MDBdLFsiYnVpbGQvZ2V0VGV4ZWxSYW5nZVJlY3RzLUQ2NEZmVGVULmpzIiwxMDU2Ml0sWyJidWlsZC9tYWluLUI1ZlBaSDFNLmpzIiwxOTkzMzY3XSxbImJ1aWxkL21haW4taE9jTzZwenUuY3NzIiwyNTQ1ODFdLFsiYnVpbGQvc291bF9saW5rZXItSkk3X1p6RncuanMiLDMzMjkxODBdLFsiYnVpbGQvdGFsZW50cy1DM3FnZWEwMy5qcyIsOTYxNl0sWyJidWlsZC93ZWJ3b3JrZXJBbGwtQ0tPUE5OblYuanMiLDE1NTAyXSxbImluZGV4Lmh0bWwiLDUzMDQzXSxbInJlbGVhc2UuanNvbiIsODE2Nl0sWyJzYXZlLXRyYW5zZmVyLmpzIiwxNjE3N10sWyJzdGFuZGFsb25lLWFkdmFuY2VkLW91dGZpdHMuanMiLDU3OV0sWyJzdGFuZGFsb25lLWFkdmFuY2VkLXByb2dyZXNzaW9uLmpzIiw1NTVdLFsic3RhbmRhbG9uZS1hZHZhbmNlZC1za2lsbC1uYW1lcy5qcyIsMjg0Nl0sWyJzdGFuZGFsb25lLWFkdmFuY2VkLXNraWxscy5qcyIsNTU1NzddLFsic3RhbmRhbG9uZS1hd2FrZW5pbmcuanMiLDIwMDRdLFsic3RhbmRhbG9uZS1iYXR0bGUtY29udHJvbHMuanMiLDEzOTQxXSxbInN0YW5kYWxvbmUtYm9zcy1zdW1tb25zLmpzIiwxNjQwXSxbInN0YW5kYWxvbmUtY2hhdC1rZXlib2FyZC5qcyIsMjM1N10sWyJzdGFuZGFsb25lLWNvbnRlbnQuY3NzIiw4NTE1XSxbInN0YW5kYWxvbmUtY29udGVudC5qcyIsMTc5MjRdLFsic3RhbmRhbG9uZS1mYWxjb24uanMiLDY4MTBdLFsic3RhbmRhbG9uZS1nbGFzdC1oZWltLXN0b3J5LmpzIiwyMTU3MF0sWyJzdGFuZGFsb25lLWdsYXN0LWhlaW0uanMiLDMwNTY2XSxbInN0YW5kYWxvbmUtamV3ZWxlci5qcyIsNTg2NF0sWyJzdGFuZGFsb25lLWxhYnlyaW50aC5qcyIsMzEyOV0sWyJzdGFuZGFsb25lLW1pcnJvci1pbWFnZS5qcyIsODUwN10sWyJzdGFuZGFsb25lLW5ld3MuanMiLDQzNDhdLFsic3RhbmRhbG9uZS1vcmMtdmlsbGFnZS5qcyIsMjcwOV0sWyJzdGFuZGFsb25lLXBhcnR5LWNoYXQuanMiLDEwMTE1XSxbInN0YW5kYWxvbmUtcGFydHktY2xpZW50LmpzIiwxNDAxMl0sWyJzdGFuZGFsb25lLXBhcnR5LWNvbWJhdC5qcyIsMjgxM10sWyJzdGFuZGFsb25lLXBhcnR5LWNvbmZpZy5qc29uIiwxOF0sWyJzdGFuZGFsb25lLXBhcnR5LWhlYWxpbmcuanMiLDQyMTldLFsic3RhbmRhbG9uZS1wYXJ0eS1pbnZpdGUuanMiLDE3NzRdLFsic3RhbmRhbG9uZS1wYXJ0eS1sb290LWZlZWQuanMiLDE1MzRdLFsic3RhbmRhbG9uZS1wYXJ0eS1waWNrZXItdGFwcy5qcyIsMjIyOF0sWyJzdGFuZGFsb25lLXBhcnR5LXByb3RvY29sLmpzIiw5MDY0XSxbInN0YW5kYWxvbmUtcGFydHktdWkuanMiLDE4MjAzXSxbInN0YW5kYWxvbmUtcGFydHktd2luZG93LmpzIiwxMDE2NV0sWyJzdGFuZGFsb25lLXBhcnR5LmNzcyIsMzA2MzVdLFsic3RhbmRhbG9uZS1weXJhbWlkLXBsYXllci5qcyIsNDI5M10sWyJzdGFuZGFsb25lLXB5cmFtaWQtc3RhdHVzLmpzIiw2MzQwXSxbInN0YW5kYWxvbmUtcHlyYW1pZC5qcyIsMTE0MThdLFsic3RhbmRhbG9uZS1zcGxhc2guY3NzIiw1MTI2XSxbInN0YW5kYWxvbmUtc3RhZ2Utc3RhdGUuanMiLDYwMjldLFsic3RhbmRhbG9uZS10b3dlci1ydW50aW1lLmpzIiw0MTQxXSxbInN0YW5kYWxvbmUtdG93ZXIuanMiLDEyMjk3XSxbInN0YW5kYWxvbmUtdG93bi1jYW1lcmEuanMiLDYxODhdLFsic3RhbmRhbG9uZS10b3duLWNhcHRhaW4uanMiLDM2NTRdLFsic3RhbmRhbG9uZS10b3duLWNoYXQtZmVlZC5qcyIsNjk1M10sWyJzdGFuZGFsb25lLXRvd24tY2hhdC1wcm90b2NvbC5qcyIsNTIzMV0sWyJzdGFuZGFsb25lLXRvd24tY2hhdC5qcyIsODM0N10sWyJzdGFuZGFsb25lLXRvd24tY29uZmlnLmpzb24iLDNdLFsic3RhbmRhbG9uZS10b3duLWluc3BlY3QtcHJvdG9jb2wuanMiLDUzMTFdLFsic3RhbmRhbG9uZS10b3duLWluc3BlY3QuanMiLDQ2ODJdLFsic3RhbmRhbG9uZS10b3duLW1vdGlvbi5qcyIsMzQ4NF0sWyJzdGFuZGFsb25lLXRvd24tbmV0d29yay5qcyIsMTQyMTVdLFsic3RhbmRhbG9uZS10b3duLXBhcnR5LXByb3RvY29sLmpzIiwxMjc3XSxbInN0YW5kYWxvbmUtdG93bi1wYXJ0eS5qcyIsOTUwMF0sWyJzdGFuZGFsb25lLXRvd24tcHJvdG9jb2wuanMiLDkyMDRdLFsic3RhbmRhbG9uZS10b3duLXF1aWNrLXBhcnR5LmpzIiwxMzE4Ml0sWyJzdGFuZGFsb25lLXRvd24tcm9vbXMtY2xpZW50LmpzIiw3NTc1XSxbInN0YW5kYWxvbmUtdG93bi1yb29tcy5jc3MiLDU4OTldLFsic3RhbmRhbG9uZS10b3duLXJvb21zLmpzIiwxNzIxOV0sWyJzdGFuZGFsb25lLXRvd24tc2VydmljZXMuanMiLDY3NzRdLFsic3RhbmRhbG9uZS10b3duLXdoaXNwZXIuanMiLDg0MjFdLFsic3RhbmRhbG9uZS10b3duLmNzcyIsNzQ3NV0sWyJzdGFuZGFsb25lLXRvd24uanMiLDIwMTcwXSxbInN0YW5kYWxvbmUtd2VhcG9uLWRyb3BzLmpzIiwxNjg1XSxbInZlbmRvci9zdXBhYmFzZS1jbGllbnQuanMiLDIyNzYyMl0sWyJjdXN0b20vcXVhbGl0eS1vZi1saWZlLWNvcmUubWpzIiw4MjA4XSxbImN1c3RvbS9xdWFsaXR5LW9mLWxpZmUubWpzIiwxMzYwM10sWyJjdXN0b20vcXVhbGl0eS1vZi1saWZlLmNzcyIsODc0M10sWyJjdXN0b20vZmxvYXRpbmctY2hhdC5tanMiLDI2NDRdLFsiY3VzdG9tL3Byb2dyZXNzaW9uLWNvcmUubWpzIiwxMjcxNF0sWyJjdXN0b20vcHJvZ3Jlc3Npb24ubWpzIiwzMTAxM10sWyJjdXN0b20vcHJvZ3Jlc3Npb24uY3NzIiw1MjI1XSxbImN1c3RvbS9zZXRzLW5nLWNvcmUubWpzIiwxMDg2OF0sWyJjdXN0b20vc2V0cy1uZy5tanMiLDgwMDJdLFsiY3VzdG9tL3N0YXRzLWJhbGFuY2UtY29yZS5tanMiLDE0OTk0XSxbImN1c3RvbS9zdGF0cy1iYWxhbmNlLm1qcyIsNDIwNl0sWyJjdXN0b20vY2xvdWQtY29uZmlnLm1qcyIsMzIzXSxbImN1c3RvbS9jbG91ZC1zeW5jLWNvcmUubWpzIiwxMjEzNl0sWyJjdXN0b20vY2xvdWQtc3luYy5tanMiLDI2NDM0XSxbImN1c3RvbS93YXJkcm9iZS5tanMiLDU3NzJdLFsiY3VzdG9tL3RyaWFsLXRvd2VyLm1qcyIsMzA5M10sWyJjdXN0b20vYWR2YW5jZWQtdHJpYWxzLm1qcyIsMjQ4Ml0sWyJjdXN0b20vZmVzdGl2YWwtbWFpbC1jb3JlLm1qcyIsMTAyODRdLFsiY3VzdG9tL2Zlc3RpdmFsLW1haWwubWpzIiwxMDg3OF0sWyJjdXN0b20vb25saW5lLWNvcmUubWpzIiwxOTA1MV0sWyJjdXN0b20vb25saW5lLXNvY2lhbC5tanMiLDQyODQwXSxbImN1c3RvbS9oZC1ncmFwaGljcy5tanMiLDE0Nzc4XSxbImN1c3RvbS9zdGVwMC1maXhlcy5tanMiLDE1ODgyXSxbImN1c3RvbS9zZWVkLWNoYWxsZW5nZS1jb3JlLm1qcyIsMTM4NDVdLFsiY3VzdG9tL3NlZWQtY2hhbGxlbmdlLm1qcyIsMjgyMTJdLFsiY3VzdG9tL3RhYmxldC1yZXNwb25zaXZlLmNzcyIsMTQwNDhdLFsiZXh0ZW5zaW9ucy9nZWFyLmpzIiw3ODFdLFsic3RhbmRhbG9uZS1ib3NzLWZ1cnkuanMiLDQ2NTldLFsic3RhbmRhbG9uZS10aW1lLXN0b3AuanMiLDU1MDVdLFsic3RhbmRhbG9uZS1jYXJkLXRyaWdnZXJzLmpzIiw3NzBdLFsic3RhbmRhbG9uZS1nZWZmZW4tZHVuZ2Vvbi5qcyIsNjI5OF0sWyJzdGFuZGFsb25lLWNsb2NrLXRvd2VyLmpzIiw1MzM2XSxbInN0YW5kYWxvbmUtY2xvY2stdG93ZXItY2FyZHMuanMiLDcyMDVdLFsic3RhbmRhbG9uZS1zcGhpbnguanMiLDI5NzddLFsic3RhbmRhbG9uZS1iaW9sYWIuanMiLDI4OTJdLFsic3RhbmRhbG9uZS1hYnlzcy5qcyIsNTMwMV0sWyJjdXN0b20vd2ludGVyLWxhYi5tanMiLDgyMTJdLFsic3RhbmRhbG9uZS13aW50ZXIuanMiLDI0OTZdLFsiY3VzdG9tL2NhbXAtY29yZS5tanMiLDUyMDBdLFsiY3VzdG9tL2NhbXAubWpzIiw5NzQ3XSxbImN1c3RvbS9jYW1wLmNzcyIsMzMwNF0sWyJjdXN0b20vbWF5YS1jb3JlLm1qcyIsMTQ3N10sWyJjdXN0b20vbWF5YS5tanMiLDUxMzFdLFsiY3VzdG9tL21heWEuY3NzIiwxODgxXSxbInN0YW5kYWxvbmUtdHVydGxlLmpzIiwyMzg3XSxbImN1c3RvbS9yYWlkLWNvcmUubWpzIiwzNzczXSxbImN1c3RvbS9kYXJrLXJhaWQubWpzIiw5OTcwXSxbImN1c3RvbS9kYXJrLXJhaWQuY3NzIiwyMzQ5XV0='));
const SHELL_HASHES = {"app-icons/app-ro-192.png":"mvJsKapvblTEJNQM5OERrkAoMLUJVp7qurDebjKeXeU=","app-icons/app-ro-512.png":"BdyOUiCTqX7/IGf4FwNB0GQGN50emp5h/s9Kb1L+mTU=","app-icons/app-ro-apple-180.png":"tJeJik5FslRbjXsofa2AjSZ8gSa4f2ESOvDbB6ez/Lg=","app-icons/app-ro-maskable-512.png":"UllMc3E6ot4tbqHS+8F3JjjphUim180aIEXFqoBW7ns=","app-icons/favicon-ro-64.png":"7nQFXRJ8w8Tamw2hTEtOS43j6gpq9c3I3gUX5Rnep/o=","app-manifest.json":"MWe1HyYLFCAVjN8oLzEB0cCoIzS/QmhMurHrW5cKZ1o=","build/BitmapFont-B2MIq56N.js":"O0EXBwTL6mldEi/r0GxWcxEPEnKJeLYoV3QBf/Zcqmo=","build/CanvasPool-bLqDWbUq.js":"HoJvmqjcwPrFnA/1xWIorqcQbMrQdkVvYK3tmG36NcE=","build/CanvasRenderer-CVtHmi6Y.js":"5cp1448bOij+FRRGhJQg/yRV3fDCbEzxZeDSQLb7hS4=","build/Filter-CdgHYU0z.js":"HeBWM+xgIzyhP9rQlBtIbwawLDZhRAvIZuunjUo3VA8=","build/RenderTargetSystem-DFvhp5dt.js":"VO8d7h8N3+tCL9KzJpFYtfdcQEcL1NuMuOI+ssk/YHE=","build/TextStyle-CK9MK7vO.js":"64NykJqQWZNYl9sSQcs26fONCIK0gEdCUtMnU/tGHIA=","build/WebGLRenderer-DjaZVPjM.js":"I1+yfDaNfmowr6BnXAB9sNIpvb4ttTPM4SB8E/yn8y8=","build/WebGPURenderer-DkwwkV_S.js":"JMqjH1gMq/TjxLAX/karHSpP3nzAlLfWNR0JoCZvtlE=","build/browserAll-1QQsiAzG.js":"BsvbR6wyQjkCXMTkbm31YhIBWeePnLnKk7rzJ1b+EcA=","build/getPo2TextureFromSource-BiHw05bk.js":"yEUL8p8X8GdgvBi7AzpQYqfEB+gYZdPc/DIpKFEa0zE=","build/getTexelRangeRects-D64FfTeT.js":"5/eKQ+cj7fMeGHtOR/eXVd+CFol1TpJ+tSuKWWLwHLo=","build/main-B5fPZH1M.js":"9yVc25KPWO+AOuZbXntaWZ+1MztNnYH6io0Vek2/b6w=","build/main-hOcO6pzu.css":"oDmUY47kBq+XK8ULNXqafoBbpzUeZqL9gBn2kh0iFuU=","build/soul_linker-JI7_ZzFw.js":"4wAWy9uZbgCIVgN1ILAlEt0xwN1frK5XpVw+90DHu9E=","build/talents-C3qgea03.js":"ieiFlcJe+jdn9hdwdKqE4ifjEvn9X5Xjj62zApJiFNs=","build/webworkerAll-CKOPNNnV.js":"3Qjl3/ErpXWKikXhw3FMMwC917XSFqME4203yzzCmv8=","index.html":"GbOqaMbZVGT3T3G20a54bQAjxQEWQNsTCPk/3DyHE/A=","release.json":"BtDxyz02ScWgv/MOHij8qwghRLzgwDj1Jle/WzQYMEQ=","save-transfer.js":"puFhD00x/nso9VBh8mUaB1pa3anDmJoyyfaGiQUL/Is=","standalone-advanced-outfits.js":"v6djNW8BUHhX+LcWeRi1o6k3RWi4dP8azxou9V5n7Wo=","standalone-advanced-progression.js":"DLQnL91OKHPOO6uCoYriRcYN+YaX1BDnzzCTDgBQKhI=","standalone-advanced-skill-names.js":"szXySl/IngPlTHKtLHH3F1G9AR51g8/klAs21nkpU68=","standalone-advanced-skills.js":"bPLmNFN7LZ4DcaKGAuQHp1Lu91125h8iimT86h74LOE=","standalone-awakening.js":"b06Qf8afy4y+aArN05049KJeYsD/SUQGzOVo7QzpNU8=","standalone-battle-controls.js":"txb1S9BFRTdkHVpb90YV09dxf370d3sDMlECK8XkE0k=","standalone-boss-summons.js":"AKgK/X52ouz81ZNjSb7sB87KJUsygKZDscMoWsoXDSQ=","standalone-chat-keyboard.js":"L0V6+FMx8DPDeR48eRsjHhw1cwXOhpDbVy1OkcL/4uY=","standalone-content.css":"XYf/nr5MiReabp2QGBvcUE+tivRQPRMRS2Ar8fJnytU=","standalone-content.js":"LL9SGLUEmOi6QsllED0rBheswHJuC6Z+45Jv5Y38+8A=","standalone-falcon.js":"M3QVYN/YfzooKtOkHBvPh99dKzq/my5IlUwmhgf0FUc=","standalone-glast-heim-story.js":"pq5hPaiQ857MKwpGtTXN5nDuts1uFAt/0OpP1jEcs3o=","standalone-glast-heim.js":"S2ThwdjuHpejKoK5RW2f6MHeUj1xnPm79RuSyEKxtPI=","standalone-jeweler.js":"3gz82uQvPdIjBYSZaBDGqZThFtBsHI5JP9hVwS3/3y8=","standalone-labyrinth.js":"/Ff/Gcy0VM88dB5dG1SUZwWKz4rg+8d6xRgb/9/PdVk=","standalone-mirror-image.js":"HO/GdZLpZvw9wXzSTF6m7Knx49QgUJPbq2ThGfHnbQ8=","standalone-news.js":"U0UrQM2STT4xdYw02r/Ol+tdppCCzlmpavAbr5OiwZ0=","standalone-orc-village.js":"GA5NOJC5nsCcqj+rUVL5nPCtaEA44ObRb1b1FQTvTIU=","standalone-party-chat.js":"7otS3oI1LloG8QqgYVpWlFhz0azTuEQhhOwXojWT6Rk=","standalone-party-client.js":"ECbWBis4yFHoTKqk9T+VnFPEyg1cpldvehBoEyR4K1k=","standalone-party-combat.js":"iDIohFwmgDsL1IMtYK5gea0wM89X1vz2wpQhCw4cBZY=","standalone-party-config.json":"cYfR6OKk1hsdxd/tsi1wOkYt8hRw4MFFNlsg+z7UZ8M=","standalone-party-healing.js":"SQ6woxUU2k+/CCyIP3blBSZE1rHZjT24xNbr2z4rEpY=","standalone-party-invite.js":"wBHVgMdx3yJS5s74n0TtlVu6oqmvaFa+F0CAKqx5bF8=","standalone-party-loot-feed.js":"nABUySHecQDnhrmYmhy6CrovO0xtpjujWjxk9BoUqRw=","standalone-party-picker-taps.js":"AFx9wZdWH11ORSxzJ8fL+quCEZlscqcMXWrgG3a+ujw=","standalone-party-protocol.js":"vIRGueoICoDLgR/ZveEWj+bq2RwOD775kHYnwJTl5vU=","standalone-party-ui.js":"JzxKg1/fMm0zWwoygVq0TMM5BulTAOBxZO5UnHBByy4=","standalone-party-window.js":"/6upGmqnCv998wNo0dsbatBfoxkzG/lsDrQu2+UiKS8=","standalone-party.css":"zL7aR5QzSSLpdIKmVK54vp2jBJ/IPoTLbEKZO36CxPg=","standalone-pyramid-player.js":"zm30xZHKz7PZPGUStRHVhm6dus9WF2Y5hDz6bhOh/+M=","standalone-pyramid-status.js":"C+MvDxbPNOT++3pzIojlZEJNX5nq69uyKekAyhfEjec=","standalone-pyramid.js":"mSgB3ooP7f5vyngBmw/qYKwBkj7ZTyc2Mz1pPb4XSE8=","standalone-splash.css":"nGk/FDDNQaDV7mo6S8MVSyLM5WQQOFdXO0LjC9yA4mY=","standalone-stage-state.js":"+tJ+8QTkaDheF6hUga6aeMn7nnlRD2LNGS4jvDNtFGc=","standalone-tower-runtime.js":"b4aMVAJVfbpXt/4JT/qdm0Ew+OZDXN34JwJku8ABRSQ=","standalone-tower.js":"75PCOvOaNyrEjveuvuuuoA8BsEni9imDp3eOWhXJJj0=","standalone-town-camera.js":"paNc/zpntV1j0o8KkHQwjaPgnlGW6P4CugPZ3BoPCi4=","standalone-town-captain.js":"JZmqLeWRo8xxL+2uVQNRL+J+HW0MYaaDw4qTRA/8Fkw=","standalone-town-chat-feed.js":"L98FYuvXGNRKmPAXcOw4PkGc2w6+WfCxdHcaukDtnqM=","standalone-town-chat-protocol.js":"Onq1cDEnV1olhH0eIH5B/GKg5QfyO/3I1WfQCDYDLM4=","standalone-town-chat.js":"tGdFiCyL15PAn3fNxKsq/7rOf+4WMwMFaKguS4E14xk=","standalone-town-config.json":"yj0WO6sFU4GCciYUBWjzvvfqrBh869doeOC2Pp5EI1Y=","standalone-town-inspect-protocol.js":"9bbza5Whx0a1ZCr9C1NmJxtC8jGmV16AznzreQnjvEM=","standalone-town-inspect.js":"uBroNnYaQvuS63BIKo3yKCmSlIlNy5JYELU5S5dIx2I=","standalone-town-motion.js":"7LZX6SHM6UCnFFqEfzRUR01WpEl+fe1ngxkHUXNkKAw=","standalone-town-network.js":"wJlrlCBUgJxKNBF5a/1dKoSdGC8Krbf0WB8h04z02/o=","standalone-town-party-protocol.js":"cMaNZYM+ClP77eQer+QNsJfLuj73QGHmpsdFrZx5Fpg=","standalone-town-party.js":"R9Sswt6lYlSMT6xRNmX7/EbotTMX/r03rLhY2PVu+fg=","standalone-town-protocol.js":"y7GC3zoPZoFv90N6YosO467YHFfbIbxHGKWuJOcw5b0=","standalone-town-quick-party.js":"zTxjTKX9iB0JpQJx+Uua69vIjDH0amU/Av12Z1hWUeQ=","standalone-town-rooms-client.js":"z//ibG76rTgQKDg/hYwJ30le47hwp7cRphx1iCaPnuw=","standalone-town-rooms.css":"3pbA1v1hK6vDQ2o9W5AaW6ODZg53GulcVg0um537HDE=","standalone-town-rooms.js":"fhfDAuYdRKaLNnIwtjFBc2HEVQ0YTyDSuYutegAzhP8=","standalone-town-services.js":"DvCKD0LRp+ywW+jAYwrf6VlEWVqyLJppo5lpWBzsVSk=","standalone-town-whisper.js":"9amT2OvAgO6mt94yCimR/5e5B8Nf36LxHpB4nkGGWAw=","standalone-town.css":"0/wHQRNzmBvUc3FzHxaNBSpWzv5iaIniJmpUK3pJ2v8=","standalone-town.js":"1Nr/FbkCEKf5B6egqcBypgJnCYNsf82snJ/9w8r/wTA=","standalone-weapon-drops.js":"/CbRLUqJFLSsmW7nxqSQSNDrxEqfC5eTXYqtleQO5NE=","vendor/supabase-client.js":"vM77NdlI5srTl5MMbKdL93X3SQHTM6J4KOR19qQHJis=","custom/quality-of-life-core.mjs":"jV3agP6ADA/sFHZ/+UWGWWmHIIQL0Ncnp9VJ+XHBtMQ=","custom/quality-of-life.mjs":"3ty6PYXhgtZ9mNG8lBHYI8iJplDMnS3q3QZ1RotM7/4=","custom/quality-of-life.css":"qnZOxd1TZi6rlEzoSBdhB7JpKQq/Wz4xh4qP+4Enu3I=","custom/floating-chat.mjs":"hDl5k9mmRRQyGbkvqJiToOuiIEwvLvLsVdCegjkqmyQ=","custom/progression-core.mjs":"SdYCv4eQVqEgpUjBJZWTJ/8CXvi+9+CRf5MvayapVdw=","custom/progression.mjs":"sUEFz8FjcSt8QryP+yL8H4Xuo/2jFk0BXJKlr6gn4Fk=","custom/progression.css":"hVcyIluKT1uFsQsJuun3T54jTH9rIlU9H1u8ObnncqM=","custom/sets-ng-core.mjs":"tWJStM0e9RGtDgga4yoA2q9RrPVWPHpyLQGCWhhlJMM=","custom/sets-ng.mjs":"Hfg4aeQrWwnuUe63LYsxr4CaSton69uGspa1HtpkrhU=","custom/stats-balance-core.mjs":"uCD4OTHAqfG87HXa7TfQ7VuW65zG8Yio1ITT9rF16qo=","custom/stats-balance.mjs":"Sc8LnPg5aY7f6uxPKXEV3t7GqyJb4qsVRPdaC2KNGpw=","custom/cloud-config.mjs":"0OrQ2JuexDcHwAIJkcbPwGvyVeVJNI18OGm37e4QTPk=","custom/cloud-sync-core.mjs":"PTpeFZFBqePPMVtmdVUkMoYKBK0GIu/2dRBmcvSoR2I=","custom/cloud-sync.mjs":"mCOlB67B5/QCKCxou54SQQWj1tPKfQRkuOQwXENF0jU=","custom/wardrobe.mjs":"3TwoCrSEoXTGye3tPXyCGvmiil9eHR0gD5+1AOp4rN0=","custom/trial-tower.mjs":"U8tvkWfY73zsZcuqOXCk+9cZQ4ZwbzBV+O/+6nnn4V8=","custom/advanced-trials.mjs":"ugzAdhOA6abyvSTuTTgGgXPwCNINE4uidBhgOUZ/oTQ=","custom/festival-mail-core.mjs":"oBcdvRwF8gUGmx33PW0iii0PwB9ysYm6NiV2UqrEDz4=","custom/festival-mail.mjs":"A5HRx2JzD3VlTEwMyGq5KvkDpAOruDe6g+o6+eWitAI=","custom/online-core.mjs":"nBsiUxvOUqlItQmE+x1twLwWNbsE8IZOTuqbuq+Nbfs=","custom/online-social.mjs":"r1DiDAEU2m7Ao7a18Vy4aXVs24HOsQz+eTcB2jlAmnk=","custom/hd-graphics.mjs":"CHE7s+H+IHXNsSypuhUaqtXVW0RPhnhAiSOJkMFXMNI=","custom/step0-fixes.mjs":"aD7+WA/98orx/iZFQRLeJb6OzwRRN6eT9MuxeVxY4VI=","custom/seed-challenge-core.mjs":"30aa/Ao6OaI3HYxMiuprfKaHq3wNdZBWNKy6jeW8lOk=","custom/seed-challenge.mjs":"t02EzCZLMyRtoxDj1+YJ4ajyb1DzHqElC6Et4xLd6DA=","custom/tablet-responsive.css":"NF5adKc8TyLHFgpP4cqo53YOuMaisyX9sPsSlaXKqcM=","extensions/gear.js":"HdyrkOP+tZVjQErUH3n7r93UcSfx6cqj1wj6Vh1ywiE=","standalone-boss-fury.js":"BY4sA1Zk2Hu/7A4sx/lqYJQZ8uQDFZTdxIoj0xAakBo=","standalone-time-stop.js":"6OFEGp7zWcf8GFYlRn06EjmplDLQzszwxETEGhx1SrU=","standalone-card-triggers.js":"l4zYekfbtKNQ3aFX9cY4wsHzb9XLQSFloQQ2N7up6FI=","standalone-geffen-dungeon.js":"3IheHnOhPigXKxGgMuUsHgpPCta8XARu4FJXKR4c/W0=","standalone-clock-tower.js":"GsSB8bi5t/hmhWUhieJHbbII/zRPuCphwLVuTYE/jZA=","standalone-clock-tower-cards.js":"lJ8PU8eJyLu9wyKguWdI+vGtJPFtjYtajuFn/HGt0HY=","standalone-sphinx.js":"gW2kBdtdXCTYZMleQcDo8R1qJg8YFpI+4PiiJb30Cjs=","standalone-biolab.js":"h9c/aIBEH5/W15DgO5TymBEoksfmS6GFvolQw0Jrf58=","standalone-abyss.js":"EUBHTEGIOBj+s9pnYz5/MIPQGuM++wuu6Zyzowlnhpg=","custom/winter-lab.mjs":"j3K3g7yBdFToluXGB9Qnm6YzVnFuEzIgnE0J59ptbw8=","standalone-winter.js":"vAa/5p+1wL5UgcI+HkHqsbH+ZFXVmFR8/S7xAit9cmE=","custom/camp-core.mjs":"Oq+tItvlrnousrzBAixhehwh56CgMRWyQlYK+j/VmFM=","custom/camp.mjs":"x1G4Z9ytR21e6Uj1gczDC6ZEyg5MnlBHECM90qn6Qqs=","custom/camp.css":"tKcmc1Mk3k/BnX7S2iHY8Nb1YAfUkjb87ESD7BW0pLE=","custom/maya-core.mjs":"ewtOkzS4XYTVnqYJymsiLiduhHLbektc0GE2kvRySpE=","custom/maya.mjs":"GLdFpJX91VRN7BOXsEt+6quz6MuwaUG2KYdddPqGX0w=","custom/maya.css":"c+z/49EATRp6XPSQppv59Ck2WvSdjEJvEEnC9fe2Aa0=","standalone-turtle.js":"CZqJislFefyTKcfVPQyAi/4Xlu4CEMS6EZKeUKPlbTY=","custom/raid-core.mjs":"GfvD7CMv7lXL+qBp0zWYVd+FfK2jDrk93k77uAfIBYY=","custom/dark-raid.mjs":"0XWfUMav3Z9QiXyHSs1/WsWuvYul1ctGx2RtQri4Pqo=","custom/dark-raid.css":"6R/7PJPfnN+PUvtJ/772jan8IZ02Vbql05oRVZ4s6pQ="};
const SCOPE = new URL(self.registration.scope);
const INDEX = new URL('index.html', SCOPE).href;

const TOTAL = PRECACHE.reduce((n, [, size]) => n + size, 0) || 1;

// lo que lleva bajado, a las páginas abiertas (como mucho cada 100 ms): la portada enseña «Actualizando… X%» (pwa.ts)
let loaded = 0;
let lastReport = 0;
async function report(force) {
  const now = Date.now();
  if (!force && now - lastReport < 100) return;
  lastReport = now;
  const p = Math.min(1, loaded / TOTAL);
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage({ t: 'sw-progress', p });
}

// cada archivo se cuenta mientras llega (leyendo una copia) y se guarda entero; si falla uno, falla la instalación
// (como addAll) y se queda la versión de antes
async function precache() {
  const cache = await caches.open(SHELL);
  let cursor = 0;
  const worker = async () => {
    while (cursor < PRECACHE.length) {
      const [u, size] = PRECACHE[cursor++];
      // Reuse verified bytes even on the first upgrade from a legacy shell.
      let res;
      try {
        const prior = await caches.match(new URL(u, SCOPE).href, { ignoreVary: true });
        const candidate = prior || await fetch(u, { cache: 'force-cache', priority: 'low' });
        if (candidate.status === 200 && SHELL_HASHES[u]) {
          const digest = await crypto.subtle.digest('SHA-256', await candidate.clone().arrayBuffer());
          if (btoa(String.fromCharCode(...new Uint8Array(digest))) === SHELL_HASHES[u]) res = candidate;
        }
      } catch {}
      if (!res) res = await fetch(u, { cache: 'reload', priority: 'low' });
      if (!res.ok) throw new Error(u + ': ' + res.status);
      loaded += size;
      void report(false);
      await cache.put(u, res);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, PRECACHE.length) }, worker));
  await report(true);
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache());
});

self.addEventListener('activate', (e) => {
  const keep = [SHELL, ASSETS, FONTS];
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ro-') && !keep.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// precarga desde la plaza (prefetch.ts): la página manda los archivos de los mapas de sus stages y aquí se bajan y
// guardan de uno en uno, sin pasar por la página (en el iPhone, la memoria de la página es la que cierra Safari).
// 'warm-stop' (al salir de la plaza) la corta para dejar la red a la partida.
let warmGen = 0;
let warmAbort = null;
async function warm(gen, urls) {
  const cache = await openCache(ASSETS);
  if (!cache) return;
  const abort = (warmAbort = new AbortController());
  for (const u of urls) {
    if (gen !== warmGen) return;
    try {
      if (await cached(cache, u, { ignoreVary: true })) continue;
      const net = new URL(u);
      net.searchParams.set('v', ASSETS);
      const res = await fetch(net.href, { signal: abort.signal, priority: 'low' });
      if (res.ok && res.status === 200 && gen === warmGen) await cache.put(u, res).catch(() => {});
    } catch {
      // cortada o sin red: lo que falte se bajará al jugar
    }
  }
}

// la página manda 'skip-waiting' cuando el jugador acepta la versión nueva
self.addEventListener('message', (e) => {
  const d = e.data;
  if (d === 'skip-waiting') self.skipWaiting();
  else if (d && d.t === 'release?') e.ports[0]?.postMessage({ t: 'release', release: RELEASE });
  else if (d && (d.t === 'warm' || d.t === 'warm-stop')) {
    warmGen++;
    warmAbort?.abort();
    warmAbort = null;
    if (d.t !== 'warm' || !Array.isArray(d.urls)) return;
    const urls = d.urls.filter((u) => typeof u === 'string' && u.startsWith(SCOPE.origin + SCOPE.pathname + 'assets/'));
    e.waitUntil(warm(warmGen, urls));
  }
});

// ignoreVary: el servidor puede mandar "Vary: Origin" y los módulos JS/CSS se piden con cabecera Origin
// version: se añade a la URL al bajarlo (?v=) para que la CDN (Cloudflare) no devuelva la copia de antes del despliegue
// la caché puede fallar (borrados los datos del sitio con el worker aún vivo, almacenamiento lleno o bloqueado): entonces
// se va a la red como sin worker, en vez de dejar la página sin sus archivos
const openCache = (name) => caches.open(name).catch(() => null);
const cached = (cache, req, opts) => (cache ? cache.match(req, opts).catch(() => undefined) : undefined);
const store = (cache, req, res) => void cache?.put(req, res).catch(() => {});

async function cacheFirst(req, cacheName, version) {
  const cache = await openCache(cacheName);
  const hit = await cached(cache, req, { ignoreVary: true });
  if (hit) return hit;
  let net = req;
  if (version) {
    const u = new URL(req.url);
    u.searchParams.set('v', version);
    net = u.href;
  }
  const res = await fetch(net);
  if (res.ok && res.status === 200) store(cache, req, res.clone());
  return res;
}

// el índice de los assets va siempre a la red (la caché solo sin conexión): si se pidió mientras se subía un
// despliegue y se guardó uno viejo, con cacheFirst se quedaría atascado y el código nuevo no encontraría lo nuevo
async function networkFirst(req, cacheName) {
  const cache = await openCache(cacheName);
  try {
    const res = await fetch(req, { cache: 'no-store' });
    if (res.ok && res.status === 200) store(cache, req, res.clone());
    return res;
  } catch (err) {
    const hit = await cached(cache, req, { ignoreVary: true });
    if (hit) return hit;
    throw err;
  }
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await openCache(cacheName);
  const hit = await cached(cache, req, { ignoreVary: true });
  const net = fetch(req).then((res) => {
    if (res.ok || res.type === 'opaque') store(cache, req, res.clone());
    return res;
  });
  return hit || net;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  // la música va por <audio>, que pide trozos (Range): esa la sirve la red tal cual
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(staleWhileRevalidate(req, FONTS));
    return;
  }
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;

  // solo la portada es el juego; otras páginas (legal.html) van a la red como cualquier web
  if (req.mode === 'navigate' && (url.pathname === SCOPE.pathname || url.pathname === SCOPE.pathname + 'index.html')) {
    e.respondWith(caches.match(INDEX, { cacheName: SHELL, ignoreVary: true }).catch(() => undefined).then((r) => r || fetch(req)));
    return;
  }
  if (url.pathname === SCOPE.pathname + 'assets/manifest.json') {
    e.respondWith(networkFirst(req, ASSETS));
    return;
  }
  if (url.pathname.startsWith(SCOPE.pathname + 'assets/')) {
    e.respondWith(cacheFirst(req, ASSETS, ASSETS));
    return;
  }
  e.respondWith(caches.match(req, { cacheName: SHELL, ignoreSearch: true, ignoreVary: true }).catch(() => undefined).then((r) => r || fetch(req)));
});
