// generado por game/pwa-plugin.ts: no editar a mano
// SHELL, ASSETS, RELEASE y PRECACHE se rellenan al servir o publicar el juego (scripts/precache.py): no guardes aquí sus valores
const SHELL = 'ro-shell-7286285c528f';
const ASSETS = 'ro-assets-d4ee0f53f2aa';
const FONTS = 'ro-fonts';
// versión de release.json: la página solo avisa al jugador cuando cambia
const RELEASE = "1.6.0";
const PRECACHE = JSON.parse(atob('W1siYXBwLWljb25zL2FwcC1yby0xOTIucG5nIiwzMDk5NF0sWyJhcHAtaWNvbnMvYXBwLXJvLTUxMi5wbmciLDEzNzY1NF0sWyJhcHAtaWNvbnMvYXBwLXJvLWFwcGxlLTE4MC5wbmciLDI0NTkxXSxbImFwcC1pY29ucy9hcHAtcm8tbWFza2FibGUtNTEyLnBuZyIsMTA4MDc3XSxbImFwcC1pY29ucy9mYXZpY29uLXJvLTY0LnBuZyIsNTAwOV0sWyJhcHAtbWFuaWZlc3QuanNvbiIsNjY1XSxbImJ1aWxkL0JpdG1hcEZvbnQtQjJNSXE1Nk4uanMiLDEzMzY0XSxbImJ1aWxkL0NhbnZhc1Bvb2wtYkxxRFdiVXEuanMiLDc4NjJdLFsiYnVpbGQvQ2FudmFzUmVuZGVyZXItQ1Z0SG1pNlkuanMiLDE4ODI3XSxbImJ1aWxkL0ZpbHRlci1DZGdIWVUwei5qcyIsMTEzMV0sWyJidWlsZC9SZW5kZXJUYXJnZXRTeXN0ZW0tREZ2aHA1ZHQuanMiLDU0MjI0XSxbImJ1aWxkL1RleHRTdHlsZS1DSzlNSzd2Ty5qcyIsMjIxNTJdLFsiYnVpbGQvV2ViR0xSZW5kZXJlci1EamFaVlBqTS5qcyIsNzQxODldLFsiYnVpbGQvV2ViR1BVUmVuZGVyZXItRGt3d2tWX1MuanMiLDU2Nzc2XSxbImJ1aWxkL2Jyb3dzZXJBbGwtMVFRc2lBekcuanMiLDQ0NDU1XSxbImJ1aWxkL2dldFBvMlRleHR1cmVGcm9tU291cmNlLUJpSHcwNWJrLmpzIiw3MDBdLFsiYnVpbGQvZ2V0VGV4ZWxSYW5nZVJlY3RzLUQ2NEZmVGVULmpzIiwxMDU2Ml0sWyJidWlsZC9tYWluLUI1ZlBaSDFNLmpzIiwyMDIxNTE5XSxbImJ1aWxkL21haW4taE9jTzZwenUuY3NzIiwyNTQ1ODFdLFsiYnVpbGQvc291bF9saW5rZXItSkk3X1p6RncuanMiLDMzMzEyNzldLFsiYnVpbGQvdGFsZW50cy1DM3FnZWEwMy5qcyIsOTYxNl0sWyJidWlsZC93ZWJ3b3JrZXJBbGwtQ0tPUE5OblYuanMiLDE1NTAyXSxbImluZGV4Lmh0bWwiLDU0NDIwXSxbInJlbGVhc2UuanNvbiIsODE2Nl0sWyJzYXZlLXRyYW5zZmVyLmpzIiwxNjE3N10sWyJzdGFuZGFsb25lLWFkdmFuY2VkLW91dGZpdHMuanMiLDU3OV0sWyJzdGFuZGFsb25lLWFkdmFuY2VkLXByb2dyZXNzaW9uLmpzIiw1NTVdLFsic3RhbmRhbG9uZS1hZHZhbmNlZC1za2lsbC1uYW1lcy5qcyIsMjg0Nl0sWyJzdGFuZGFsb25lLWFkdmFuY2VkLXNraWxscy5qcyIsNTU1NzddLFsic3RhbmRhbG9uZS1hd2FrZW5pbmcuanMiLDIwMDRdLFsic3RhbmRhbG9uZS1iYXR0bGUtY29udHJvbHMuanMiLDE4MTUyXSxbInN0YW5kYWxvbmUtYm9zcy1zdW1tb25zLmpzIiwxNjQwXSxbInN0YW5kYWxvbmUtY2hhdC1rZXlib2FyZC5qcyIsMjM1N10sWyJzdGFuZGFsb25lLWNvbnRlbnQuY3NzIiw4NTE1XSxbInN0YW5kYWxvbmUtY29udGVudC5qcyIsMTc5MjRdLFsic3RhbmRhbG9uZS1mYWxjb24uanMiLDY4MTBdLFsic3RhbmRhbG9uZS1nbGFzdC1oZWltLXN0b3J5LmpzIiwyMTU3MF0sWyJzdGFuZGFsb25lLWdsYXN0LWhlaW0uanMiLDMwNTY2XSxbInN0YW5kYWxvbmUtamV3ZWxlci5qcyIsNTg2NF0sWyJzdGFuZGFsb25lLWxhYnlyaW50aC5qcyIsMzEyOV0sWyJzdGFuZGFsb25lLW1pcnJvci1pbWFnZS5qcyIsODUwN10sWyJzdGFuZGFsb25lLW5ld3MuanMiLDQzNDhdLFsic3RhbmRhbG9uZS1vcmMtdmlsbGFnZS5qcyIsMjcwOV0sWyJzdGFuZGFsb25lLXBhcnR5LWNoYXQuanMiLDEwMTE1XSxbInN0YW5kYWxvbmUtcGFydHktY2xpZW50LmpzIiwxNDAxMl0sWyJzdGFuZGFsb25lLXBhcnR5LWNvbWJhdC5qcyIsMjgxM10sWyJzdGFuZGFsb25lLXBhcnR5LWNvbmZpZy5qc29uIiwxOF0sWyJzdGFuZGFsb25lLXBhcnR5LWhlYWxpbmcuanMiLDQyMTldLFsic3RhbmRhbG9uZS1wYXJ0eS1pbnZpdGUuanMiLDE3NzRdLFsic3RhbmRhbG9uZS1wYXJ0eS1sb290LWZlZWQuanMiLDE1MzRdLFsic3RhbmRhbG9uZS1wYXJ0eS1waWNrZXItdGFwcy5qcyIsMjIyOF0sWyJzdGFuZGFsb25lLXBhcnR5LXByb3RvY29sLmpzIiw5MDY0XSxbInN0YW5kYWxvbmUtcGFydHktdWkuanMiLDE4MjAzXSxbInN0YW5kYWxvbmUtcGFydHktd2luZG93LmpzIiwxMDE2NV0sWyJzdGFuZGFsb25lLXBhcnR5LmNzcyIsMzA2MzVdLFsic3RhbmRhbG9uZS1weXJhbWlkLXBsYXllci5qcyIsNDI5M10sWyJzdGFuZGFsb25lLXB5cmFtaWQtc3RhdHVzLmpzIiw2MzQwXSxbInN0YW5kYWxvbmUtcHlyYW1pZC5qcyIsMTE0MThdLFsic3RhbmRhbG9uZS1zcGxhc2guY3NzIiw1MTI2XSxbInN0YW5kYWxvbmUtc3RhZ2Utc3RhdGUuanMiLDYwMjldLFsic3RhbmRhbG9uZS10b3dlci1ydW50aW1lLmpzIiw0MTQxXSxbInN0YW5kYWxvbmUtdG93ZXIuanMiLDEyMjk3XSxbInN0YW5kYWxvbmUtdG93bi1jYW1lcmEuanMiLDYxODhdLFsic3RhbmRhbG9uZS10b3duLWNhcHRhaW4uanMiLDM2NTRdLFsic3RhbmRhbG9uZS10b3duLWNoYXQtZmVlZC5qcyIsNjk1M10sWyJzdGFuZGFsb25lLXRvd24tY2hhdC1wcm90b2NvbC5qcyIsNTIzMV0sWyJzdGFuZGFsb25lLXRvd24tY2hhdC5qcyIsODM0N10sWyJzdGFuZGFsb25lLXRvd24tY29uZmlnLmpzb24iLDNdLFsic3RhbmRhbG9uZS10b3duLWluc3BlY3QtcHJvdG9jb2wuanMiLDUzMTFdLFsic3RhbmRhbG9uZS10b3duLWluc3BlY3QuanMiLDQ2ODJdLFsic3RhbmRhbG9uZS10b3duLW1vdGlvbi5qcyIsMzQ4NF0sWyJzdGFuZGFsb25lLXRvd24tbmV0d29yay5qcyIsMTQyMTVdLFsic3RhbmRhbG9uZS10b3duLXBhcnR5LXByb3RvY29sLmpzIiwxMjc3XSxbInN0YW5kYWxvbmUtdG93bi1wYXJ0eS5qcyIsOTUwMF0sWyJzdGFuZGFsb25lLXRvd24tcHJvdG9jb2wuanMiLDkyMDRdLFsic3RhbmRhbG9uZS10b3duLXF1aWNrLXBhcnR5LmpzIiwxMzE4Ml0sWyJzdGFuZGFsb25lLXRvd24tcm9vbXMtY2xpZW50LmpzIiw3NTc1XSxbInN0YW5kYWxvbmUtdG93bi1yb29tcy5jc3MiLDU4OTldLFsic3RhbmRhbG9uZS10b3duLXJvb21zLmpzIiwxNzIxOV0sWyJzdGFuZGFsb25lLXRvd24tc2VydmljZXMuanMiLDY3NzRdLFsic3RhbmRhbG9uZS10b3duLXdoaXNwZXIuanMiLDg0MjFdLFsic3RhbmRhbG9uZS10b3duLmNzcyIsNzQ3NV0sWyJzdGFuZGFsb25lLXRvd24uanMiLDIwMTcwXSxbInN0YW5kYWxvbmUtd2VhcG9uLWRyb3BzLmpzIiwxNjg1XSxbInZlbmRvci9zdXBhYmFzZS1jbGllbnQuanMiLDIyNzYyMl0sWyJjdXN0b20vcXVhbGl0eS1vZi1saWZlLWNvcmUubWpzIiw5NjQ3XSxbImN1c3RvbS9xdWFsaXR5LW9mLWxpZmUubWpzIiwzMDc1NF0sWyJjdXN0b20vcXVhbGl0eS1vZi1saWZlLmNzcyIsMTEyOTZdLFsiY3VzdG9tL2Zsb2F0aW5nLWNoYXQubWpzIiwyNjQ0XSxbImN1c3RvbS9wcm9ncmVzc2lvbi1jb3JlLm1qcyIsMTI3MTRdLFsiY3VzdG9tL3Byb2dyZXNzaW9uLm1qcyIsMzQ0MzFdLFsiY3VzdG9tL3Byb2dyZXNzaW9uLmNzcyIsOTMyNl0sWyJjdXN0b20vc2V0cy1uZy1jb3JlLm1qcyIsMTA4NjhdLFsiY3VzdG9tL3NldHMtbmcubWpzIiw4MDAyXSxbImN1c3RvbS9zdGF0cy1iYWxhbmNlLWNvcmUubWpzIiwxNDk5NF0sWyJjdXN0b20vc3RhdHMtYmFsYW5jZS5tanMiLDQ0MjddLFsiY3VzdG9tL2Nsb3VkLWNvbmZpZy5tanMiLDMyM10sWyJjdXN0b20vY2xvdWQtc3luYy1jb3JlLm1qcyIsMTU0OTRdLFsiY3VzdG9tL2Nsb3VkLXN5bmMubWpzIiwzMjE5MV0sWyJjdXN0b20vd2FyZHJvYmUubWpzIiw1NzcyXSxbImN1c3RvbS90cmlhbC10b3dlci5tanMiLDMwOTNdLFsiY3VzdG9tL2FkdmFuY2VkLXRyaWFscy5tanMiLDI0ODJdLFsiY3VzdG9tL2Zlc3RpdmFsLW1haWwtY29yZS5tanMiLDEwMjg0XSxbImN1c3RvbS9mZXN0aXZhbC1tYWlsLm1qcyIsMTE0MDBdLFsiY3VzdG9tL29ubGluZS1jb3JlLm1qcyIsMTk1MTRdLFsiY3VzdG9tL29ubGluZS1zb2NpYWwubWpzIiw1NjAxMl0sWyJjdXN0b20vaGQtZ3JhcGhpY3MubWpzIiwxNTk1MF0sWyJjdXN0b20vc3RlcDAtZml4ZXMubWpzIiwxNTg4Ml0sWyJjdXN0b20vc2VlZC1jaGFsbGVuZ2UtY29yZS5tanMiLDEzODQ1XSxbImN1c3RvbS9zZWVkLWNoYWxsZW5nZS5tanMiLDI4MjEyXSxbImN1c3RvbS90YWJsZXQtcmVzcG9uc2l2ZS5jc3MiLDE0MDQ4XSxbImV4dGVuc2lvbnMvZ2Vhci5qcyIsNzgxXSxbInN0YW5kYWxvbmUtYm9zcy1mdXJ5LmpzIiw0NjU5XSxbInN0YW5kYWxvbmUtdGltZS1zdG9wLmpzIiw1NTA1XSxbInN0YW5kYWxvbmUtY2FyZC10cmlnZ2Vycy5qcyIsNzcwXSxbInN0YW5kYWxvbmUtZ2VmZmVuLWR1bmdlb24uanMiLDYyOThdLFsic3RhbmRhbG9uZS1jbG9jay10b3dlci5qcyIsNTMzNl0sWyJzdGFuZGFsb25lLWNsb2NrLXRvd2VyLWNhcmRzLmpzIiw3MjA1XSxbInN0YW5kYWxvbmUtc3BoaW54LmpzIiwyOTc3XSxbInN0YW5kYWxvbmUtYmlvbGFiLmpzIiwyODkyXSxbInN0YW5kYWxvbmUtYWJ5c3MuanMiLDU4NzJdLFsiY3VzdG9tL3dpbnRlci1sYWIubWpzIiw4MjUxXSxbInN0YW5kYWxvbmUtd2ludGVyLmpzIiwyNDk2XSxbImN1c3RvbS9jYW1wLWNvcmUubWpzIiw1MjAwXSxbImN1c3RvbS9jYW1wLm1qcyIsOTc0N10sWyJjdXN0b20vY2FtcC5jc3MiLDMzMDRdLFsiY3VzdG9tL21heWEtY29yZS5tanMiLDE5NzldLFsiY3VzdG9tL21heWEubWpzIiw4MjE5XSxbImN1c3RvbS9tYXlhLmNzcyIsMjU4NV0sWyJzdGFuZGFsb25lLXR1cnRsZS5qcyIsMjM4N10sWyJjdXN0b20vcmFpZC1jb3JlLm1qcyIsNTI1OV0sWyJjdXN0b20vZGFyay1yYWlkLm1qcyIsMjQyNTddLFsiY3VzdG9tL2RhcmstcmFpZC5jc3MiLDMwMTBdLFsiY3VzdG9tL2ZpZWxkLXRvb2xzLm1qcyIsNTMwOF0sWyJjdXN0b20vYXNjZW5zaW9uLWNvcmUubWpzIiwxMDMyMl0sWyJjdXN0b20vYXNjZW5zaW9uLm1qcyIsODk3Ml0sWyJjdXN0b20vc2NlbmUtZ3JhcGhpY3MubWpzIiw1NzQ5XSxbImN1c3RvbS90ZXJyYWluLWNhY2hlLm1qcyIsMTY4Nl0sWyJjdXN0b20vdG91Y2gtbGF5b3V0Lm1qcyIsMTY4MThdLFsiY3VzdG9tL3RvdWNoLWxheW91dC5jc3MiLDUwNjBdLFsiY3VzdG9tL2J1aWxkLXBsYW5uZXIubWpzIiwxNjYyMl0sWyJjdXN0b20vYnVpbGQtcGxhbm5lci5jc3MiLDM4ODRdLFsiY3VzdG9tL2pvdXJuYWwubWpzIiwxMDAyN10sWyJjdXN0b20vam91cm5hbC5jc3MiLDIzMjhdLFsiY3VzdG9tL3BhcnR5Lm1qcyIsMzA3MF0sWyJjdXN0b20vY2FtcGFpZ24ubWpzIiw1MzA5XSxbImN1c3RvbS9sYW5kc2NhcGUubWpzIiw0NTIwXSxbImN1c3RvbS9iYXR0bGUtYXJ0Lm1qcyIsMTE1NjBdLFsiY3VzdG9tL2FkdmVudHVyZS1jb3JlLm1qcyIsMTAwNTddLFsiY3VzdG9tL2FkdmVudHVyZS5tanMiLDEyNjgyXSxbImN1c3RvbS9hZHZlbnR1cmUuY3NzIiwzODk1XSxbImN1c3RvbS9jb21wYW5pb25zLWNvcmUubWpzIiwyNzMwN10sWyJjdXN0b20vY29tcGFuaW9ucy5tanMiLDQyOTk0XSxbImN1c3RvbS9jb21wYW5pb25zLmNzcyIsNjQwMV0sWyJjdXN0b20vZXhwZXJpZW5jZS1jb3JlLm1qcyIsODQ0Ml0sWyJjdXN0b20vZXhwZXJpZW5jZS5tanMiLDEyOTM0XSxbImN1c3RvbS9leHBlcmllbmNlLmNzcyIsMzUyMF0sWyJjdXN0b20vc2tpbGwtcmVzcGVjLWNvcmUubWpzIiwxMjIyN10sWyJjdXN0b20vc2tpbGwtcmVzcGVjLm1qcyIsODQ0M10sWyJjdXN0b20vc2tpbGwta2l0LWNvcmUubWpzIiw3NjUzXSxbImN1c3RvbS9za2lsbC1raXQubWpzIiwxMjc2MV0sWyJjdXN0b20vYm9zcy10cmlhbC5tanMiLDk3MDBdLFsiY3VzdG9tL2Jvc3MtdHJpYWwuY3NzIiwzMDg2XSxbImN1c3RvbS9mYXJtLXFvbC1jb3JlLm1qcyIsMTA5MTBdLFsiY3VzdG9tL2dlYXItc3luYy1jb3JlLm1qcyIsMTM1NThdXQ=='));
const SHELL_HASHES = {"app-icons/app-ro-192.png":"mvJsKapvblTEJNQM5OERrkAoMLUJVp7qurDebjKeXeU=","app-icons/app-ro-512.png":"BdyOUiCTqX7/IGf4FwNB0GQGN50emp5h/s9Kb1L+mTU=","app-icons/app-ro-apple-180.png":"tJeJik5FslRbjXsofa2AjSZ8gSa4f2ESOvDbB6ez/Lg=","app-icons/app-ro-maskable-512.png":"UllMc3E6ot4tbqHS+8F3JjjphUim180aIEXFqoBW7ns=","app-icons/favicon-ro-64.png":"7nQFXRJ8w8Tamw2hTEtOS43j6gpq9c3I3gUX5Rnep/o=","app-manifest.json":"MWe1HyYLFCAVjN8oLzEB0cCoIzS/QmhMurHrW5cKZ1o=","build/BitmapFont-B2MIq56N.js":"O0EXBwTL6mldEi/r0GxWcxEPEnKJeLYoV3QBf/Zcqmo=","build/CanvasPool-bLqDWbUq.js":"HoJvmqjcwPrFnA/1xWIorqcQbMrQdkVvYK3tmG36NcE=","build/CanvasRenderer-CVtHmi6Y.js":"5cp1448bOij+FRRGhJQg/yRV3fDCbEzxZeDSQLb7hS4=","build/Filter-CdgHYU0z.js":"HeBWM+xgIzyhP9rQlBtIbwawLDZhRAvIZuunjUo3VA8=","build/RenderTargetSystem-DFvhp5dt.js":"VO8d7h8N3+tCL9KzJpFYtfdcQEcL1NuMuOI+ssk/YHE=","build/TextStyle-CK9MK7vO.js":"64NykJqQWZNYl9sSQcs26fONCIK0gEdCUtMnU/tGHIA=","build/WebGLRenderer-DjaZVPjM.js":"I1+yfDaNfmowr6BnXAB9sNIpvb4ttTPM4SB8E/yn8y8=","build/WebGPURenderer-DkwwkV_S.js":"JMqjH1gMq/TjxLAX/karHSpP3nzAlLfWNR0JoCZvtlE=","build/browserAll-1QQsiAzG.js":"BsvbR6wyQjkCXMTkbm31YhIBWeePnLnKk7rzJ1b+EcA=","build/getPo2TextureFromSource-BiHw05bk.js":"yEUL8p8X8GdgvBi7AzpQYqfEB+gYZdPc/DIpKFEa0zE=","build/getTexelRangeRects-D64FfTeT.js":"5/eKQ+cj7fMeGHtOR/eXVd+CFol1TpJ+tSuKWWLwHLo=","build/main-B5fPZH1M.js":"jaVBik4ZbFhi1VWiWq7FUIg0npV+HTXx3QHFxOlxpS8=","build/main-hOcO6pzu.css":"oDmUY47kBq+XK8ULNXqafoBbpzUeZqL9gBn2kh0iFuU=","build/soul_linker-JI7_ZzFw.js":"1QpKuu42ixEYGMrZWR2sD9lQ/el7ValIGb51ZTWUxmo=","build/talents-C3qgea03.js":"ieiFlcJe+jdn9hdwdKqE4ifjEvn9X5Xjj62zApJiFNs=","build/webworkerAll-CKOPNNnV.js":"3Qjl3/ErpXWKikXhw3FMMwC917XSFqME4203yzzCmv8=","index.html":"m4Wb1kPUT8Ei6JhFAoO1BwQdshHBqZPg55WQynK9gWQ=","release.json":"BtDxyz02ScWgv/MOHij8qwghRLzgwDj1Jle/WzQYMEQ=","save-transfer.js":"puFhD00x/nso9VBh8mUaB1pa3anDmJoyyfaGiQUL/Is=","standalone-advanced-outfits.js":"v6djNW8BUHhX+LcWeRi1o6k3RWi4dP8azxou9V5n7Wo=","standalone-advanced-progression.js":"DLQnL91OKHPOO6uCoYriRcYN+YaX1BDnzzCTDgBQKhI=","standalone-advanced-skill-names.js":"szXySl/IngPlTHKtLHH3F1G9AR51g8/klAs21nkpU68=","standalone-advanced-skills.js":"bPLmNFN7LZ4DcaKGAuQHp1Lu91125h8iimT86h74LOE=","standalone-awakening.js":"b06Qf8afy4y+aArN05049KJeYsD/SUQGzOVo7QzpNU8=","standalone-battle-controls.js":"uhCN+27AilyhQb7H9GP63Sw9BHigP96xGzxXE8Q5yMo=","standalone-boss-summons.js":"AKgK/X52ouz81ZNjSb7sB87KJUsygKZDscMoWsoXDSQ=","standalone-chat-keyboard.js":"L0V6+FMx8DPDeR48eRsjHhw1cwXOhpDbVy1OkcL/4uY=","standalone-content.css":"XYf/nr5MiReabp2QGBvcUE+tivRQPRMRS2Ar8fJnytU=","standalone-content.js":"LL9SGLUEmOi6QsllED0rBheswHJuC6Z+45Jv5Y38+8A=","standalone-falcon.js":"M3QVYN/YfzooKtOkHBvPh99dKzq/my5IlUwmhgf0FUc=","standalone-glast-heim-story.js":"pq5hPaiQ857MKwpGtTXN5nDuts1uFAt/0OpP1jEcs3o=","standalone-glast-heim.js":"S2ThwdjuHpejKoK5RW2f6MHeUj1xnPm79RuSyEKxtPI=","standalone-jeweler.js":"3gz82uQvPdIjBYSZaBDGqZThFtBsHI5JP9hVwS3/3y8=","standalone-labyrinth.js":"/Ff/Gcy0VM88dB5dG1SUZwWKz4rg+8d6xRgb/9/PdVk=","standalone-mirror-image.js":"HO/GdZLpZvw9wXzSTF6m7Knx49QgUJPbq2ThGfHnbQ8=","standalone-news.js":"U0UrQM2STT4xdYw02r/Ol+tdppCCzlmpavAbr5OiwZ0=","standalone-orc-village.js":"GA5NOJC5nsCcqj+rUVL5nPCtaEA44ObRb1b1FQTvTIU=","standalone-party-chat.js":"7otS3oI1LloG8QqgYVpWlFhz0azTuEQhhOwXojWT6Rk=","standalone-party-client.js":"ECbWBis4yFHoTKqk9T+VnFPEyg1cpldvehBoEyR4K1k=","standalone-party-combat.js":"iDIohFwmgDsL1IMtYK5gea0wM89X1vz2wpQhCw4cBZY=","standalone-party-config.json":"cYfR6OKk1hsdxd/tsi1wOkYt8hRw4MFFNlsg+z7UZ8M=","standalone-party-healing.js":"SQ6woxUU2k+/CCyIP3blBSZE1rHZjT24xNbr2z4rEpY=","standalone-party-invite.js":"wBHVgMdx3yJS5s74n0TtlVu6oqmvaFa+F0CAKqx5bF8=","standalone-party-loot-feed.js":"nABUySHecQDnhrmYmhy6CrovO0xtpjujWjxk9BoUqRw=","standalone-party-picker-taps.js":"AFx9wZdWH11ORSxzJ8fL+quCEZlscqcMXWrgG3a+ujw=","standalone-party-protocol.js":"vIRGueoICoDLgR/ZveEWj+bq2RwOD775kHYnwJTl5vU=","standalone-party-ui.js":"JzxKg1/fMm0zWwoygVq0TMM5BulTAOBxZO5UnHBByy4=","standalone-party-window.js":"/6upGmqnCv998wNo0dsbatBfoxkzG/lsDrQu2+UiKS8=","standalone-party.css":"zL7aR5QzSSLpdIKmVK54vp2jBJ/IPoTLbEKZO36CxPg=","standalone-pyramid-player.js":"zm30xZHKz7PZPGUStRHVhm6dus9WF2Y5hDz6bhOh/+M=","standalone-pyramid-status.js":"C+MvDxbPNOT++3pzIojlZEJNX5nq69uyKekAyhfEjec=","standalone-pyramid.js":"mSgB3ooP7f5vyngBmw/qYKwBkj7ZTyc2Mz1pPb4XSE8=","standalone-splash.css":"nGk/FDDNQaDV7mo6S8MVSyLM5WQQOFdXO0LjC9yA4mY=","standalone-stage-state.js":"+tJ+8QTkaDheF6hUga6aeMn7nnlRD2LNGS4jvDNtFGc=","standalone-tower-runtime.js":"b4aMVAJVfbpXt/4JT/qdm0Ew+OZDXN34JwJku8ABRSQ=","standalone-tower.js":"75PCOvOaNyrEjveuvuuuoA8BsEni9imDp3eOWhXJJj0=","standalone-town-camera.js":"paNc/zpntV1j0o8KkHQwjaPgnlGW6P4CugPZ3BoPCi4=","standalone-town-captain.js":"JZmqLeWRo8xxL+2uVQNRL+J+HW0MYaaDw4qTRA/8Fkw=","standalone-town-chat-feed.js":"L98FYuvXGNRKmPAXcOw4PkGc2w6+WfCxdHcaukDtnqM=","standalone-town-chat-protocol.js":"Onq1cDEnV1olhH0eIH5B/GKg5QfyO/3I1WfQCDYDLM4=","standalone-town-chat.js":"tGdFiCyL15PAn3fNxKsq/7rOf+4WMwMFaKguS4E14xk=","standalone-town-config.json":"yj0WO6sFU4GCciYUBWjzvvfqrBh869doeOC2Pp5EI1Y=","standalone-town-inspect-protocol.js":"9bbza5Whx0a1ZCr9C1NmJxtC8jGmV16AznzreQnjvEM=","standalone-town-inspect.js":"uBroNnYaQvuS63BIKo3yKCmSlIlNy5JYELU5S5dIx2I=","standalone-town-motion.js":"7LZX6SHM6UCnFFqEfzRUR01WpEl+fe1ngxkHUXNkKAw=","standalone-town-network.js":"wJlrlCBUgJxKNBF5a/1dKoSdGC8Krbf0WB8h04z02/o=","standalone-town-party-protocol.js":"cMaNZYM+ClP77eQer+QNsJfLuj73QGHmpsdFrZx5Fpg=","standalone-town-party.js":"R9Sswt6lYlSMT6xRNmX7/EbotTMX/r03rLhY2PVu+fg=","standalone-town-protocol.js":"y7GC3zoPZoFv90N6YosO467YHFfbIbxHGKWuJOcw5b0=","standalone-town-quick-party.js":"zTxjTKX9iB0JpQJx+Uua69vIjDH0amU/Av12Z1hWUeQ=","standalone-town-rooms-client.js":"z//ibG76rTgQKDg/hYwJ30le47hwp7cRphx1iCaPnuw=","standalone-town-rooms.css":"3pbA1v1hK6vDQ2o9W5AaW6ODZg53GulcVg0um537HDE=","standalone-town-rooms.js":"fhfDAuYdRKaLNnIwtjFBc2HEVQ0YTyDSuYutegAzhP8=","standalone-town-services.js":"DvCKD0LRp+ywW+jAYwrf6VlEWVqyLJppo5lpWBzsVSk=","standalone-town-whisper.js":"9amT2OvAgO6mt94yCimR/5e5B8Nf36LxHpB4nkGGWAw=","standalone-town.css":"0/wHQRNzmBvUc3FzHxaNBSpWzv5iaIniJmpUK3pJ2v8=","standalone-town.js":"1Nr/FbkCEKf5B6egqcBypgJnCYNsf82snJ/9w8r/wTA=","standalone-weapon-drops.js":"/CbRLUqJFLSsmW7nxqSQSNDrxEqfC5eTXYqtleQO5NE=","vendor/supabase-client.js":"vM77NdlI5srTl5MMbKdL93X3SQHTM6J4KOR19qQHJis=","custom/quality-of-life-core.mjs":"4a02ys3DmdW97h7O4z27tsFp4G3Eeitz+uQU8VdHzO0=","custom/quality-of-life.mjs":"HLdn9nFM+lJAKvjY/n7qppCDMmwKWKFxpKGIOdprR34=","custom/quality-of-life.css":"75yADv3xxhg/7W63UMdWcYhE0ljSjUzLeMt9YVoKplY=","custom/floating-chat.mjs":"hDl5k9mmRRQyGbkvqJiToOuiIEwvLvLsVdCegjkqmyQ=","custom/progression-core.mjs":"SdYCv4eQVqEgpUjBJZWTJ/8CXvi+9+CRf5MvayapVdw=","custom/progression.mjs":"9WQNZWcah+Nm/3FpZLsRJtkEd50Ey58ox03LROha5og=","custom/progression.css":"Mrd5tsVw9+dwQXsinCBnx/M4EZr58Ix70LNTSzNCQsk=","custom/sets-ng-core.mjs":"tWJStM0e9RGtDgga4yoA2q9RrPVWPHpyLQGCWhhlJMM=","custom/sets-ng.mjs":"Hfg4aeQrWwnuUe63LYsxr4CaSton69uGspa1HtpkrhU=","custom/stats-balance-core.mjs":"uCD4OTHAqfG87HXa7TfQ7VuW65zG8Yio1ITT9rF16qo=","custom/stats-balance.mjs":"vPWVlVsnJKj6Ho2ryEFbase0SyjuVc4fAPBt+aQMuMs=","custom/cloud-config.mjs":"0OrQ2JuexDcHwAIJkcbPwGvyVeVJNI18OGm37e4QTPk=","custom/cloud-sync-core.mjs":"A+7SdcpEHHGngHuvz9pKhiCGV1yY0PM8tS+EnSiUq5Q=","custom/cloud-sync.mjs":"g2MRqNAjj0XMAuU02V1LrYNDLuc7inMi8M565dEagHk=","custom/wardrobe.mjs":"3TwoCrSEoXTGye3tPXyCGvmiil9eHR0gD5+1AOp4rN0=","custom/trial-tower.mjs":"U8tvkWfY73zsZcuqOXCk+9cZQ4ZwbzBV+O/+6nnn4V8=","custom/advanced-trials.mjs":"ugzAdhOA6abyvSTuTTgGgXPwCNINE4uidBhgOUZ/oTQ=","custom/festival-mail-core.mjs":"oBcdvRwF8gUGmx33PW0iii0PwB9ysYm6NiV2UqrEDz4=","custom/festival-mail.mjs":"PuHWA68VHD7HheUl3PIbSSt39f+2UjUIW3BTLmZ0wvE=","custom/online-core.mjs":"NT5xfadUM0zdWEvV+bRDTbo0KNpx+GYvnxby5xQ/myA=","custom/online-social.mjs":"72/6LVQR7YxD5xZ9EOh5O4gpiP7/jvBaqXWRINyeNCA=","custom/hd-graphics.mjs":"yt/kBBgD7+QviddpdNvavhI6WhO/FKbExEu0wePT5yU=","custom/step0-fixes.mjs":"aD7+WA/98orx/iZFQRLeJb6OzwRRN6eT9MuxeVxY4VI=","custom/seed-challenge-core.mjs":"30aa/Ao6OaI3HYxMiuprfKaHq3wNdZBWNKy6jeW8lOk=","custom/seed-challenge.mjs":"t02EzCZLMyRtoxDj1+YJ4ajyb1DzHqElC6Et4xLd6DA=","custom/tablet-responsive.css":"NF5adKc8TyLHFgpP4cqo53YOuMaisyX9sPsSlaXKqcM=","extensions/gear.js":"HdyrkOP+tZVjQErUH3n7r93UcSfx6cqj1wj6Vh1ywiE=","standalone-boss-fury.js":"BY4sA1Zk2Hu/7A4sx/lqYJQZ8uQDFZTdxIoj0xAakBo=","standalone-time-stop.js":"6OFEGp7zWcf8GFYlRn06EjmplDLQzszwxETEGhx1SrU=","standalone-card-triggers.js":"l4zYekfbtKNQ3aFX9cY4wsHzb9XLQSFloQQ2N7up6FI=","standalone-geffen-dungeon.js":"3IheHnOhPigXKxGgMuUsHgpPCta8XARu4FJXKR4c/W0=","standalone-clock-tower.js":"GsSB8bi5t/hmhWUhieJHbbII/zRPuCphwLVuTYE/jZA=","standalone-clock-tower-cards.js":"lJ8PU8eJyLu9wyKguWdI+vGtJPFtjYtajuFn/HGt0HY=","standalone-sphinx.js":"gW2kBdtdXCTYZMleQcDo8R1qJg8YFpI+4PiiJb30Cjs=","standalone-biolab.js":"h9c/aIBEH5/W15DgO5TymBEoksfmS6GFvolQw0Jrf58=","standalone-abyss.js":"UfDmskJa/nEQIbvqnfh6axESoJHeyVG7F194/qdzAe8=","custom/winter-lab.mjs":"YY1J8Dhe3Pra8WLtI9cnchX129iSV13SNrZRil2I1XA=","standalone-winter.js":"vAa/5p+1wL5UgcI+HkHqsbH+ZFXVmFR8/S7xAit9cmE=","custom/camp-core.mjs":"Oq+tItvlrnousrzBAixhehwh56CgMRWyQlYK+j/VmFM=","custom/camp.mjs":"x1G4Z9ytR21e6Uj1gczDC6ZEyg5MnlBHECM90qn6Qqs=","custom/camp.css":"tKcmc1Mk3k/BnX7S2iHY8Nb1YAfUkjb87ESD7BW0pLE=","custom/maya-core.mjs":"TIkRz+AuIX2gWCdjZLKEUgOdUwlHfgrkj+YEbRBgeVk=","custom/maya.mjs":"IlnhxrcvtLV3ZZfbgw8LKVTevc9kvYBWKpIrD4eQE9w=","custom/maya.css":"IZnoXsw0MpjGNJcWlPebK8ddSDShzVVskehXzlVle3g=","standalone-turtle.js":"CZqJislFefyTKcfVPQyAi/4Xlu4CEMS6EZKeUKPlbTY=","custom/raid-core.mjs":"gs7qisVGots8UVB6/yoZ6M+lSJPPhTzoLP9+4RfLy3k=","custom/dark-raid.mjs":"K3wGsJ6ns57C5n9/U845AtBe3K0fLIz4oE6sRHZt97E=","custom/dark-raid.css":"NhmYcfqtE/uw7IdJIlT9CgF5NFV+HMkVQ2Sj9KU54Ao=","custom/field-tools.mjs":"tPETfVV/IIUNdK7+NTO5J5EjuCwmEt6XtjRukQ1P22Y=","custom/ascension-core.mjs":"LjAoPQcisVy7vo6IhFUSx09m0+agyovTN4rXLBMnTsU=","custom/ascension.mjs":"Ub6+xWro65o2LvTE40nLbz7M0GQg20E3FOe3Fa29Uuw=","custom/scene-graphics.mjs":"GiRDHzSHEFH5agj4U5rVWcvozKhgIhshmqKGKjqj8nM=","custom/terrain-cache.mjs":"6y7hEgMrq0Lm5BQSjuXpmbwBGNPc5+hHiG6guUDaJmE=","custom/touch-layout.mjs":"ju7XZL6pRuoQurnkUoVkPXdUFiXS8axcfkALPSd9iuw=","custom/touch-layout.css":"tt4OtBEJUNWYq3vm0tm2cI/E7InPt+Sou2ZscWN6OZQ=","custom/build-planner.mjs":"0syj3zyUNafDXqKiTLrl4nRrLAbWLMKxg42eBRR2Mtk=","custom/build-planner.css":"M7U/v4Kl8kbtP1rDGthCVfJGT7kurcBAq6ZwUI1aLCM=","custom/journal.mjs":"HxtpQaA5+tpLhaE+gkuLx+AnKrZKZ/AIlCa20YnF/KU=","custom/journal.css":"OE9/loAg0VLvOKtqtSgfz7ei4AO+vVKDPj0PTwdn9oQ=","custom/party.mjs":"lUPoxUgEnUD//Skv8zm8DpsZiKM76/HVgNx+m6RVFXo=","custom/campaign.mjs":"yTwwYqtQpUvY2NHNDhQ3BQybhVM1I43Hwf9hdyCpiVI=","custom/landscape.mjs":"atGAIWTBxbODoioeOX9nZR1CTLaPKu4dEZQ26d/5lCk=","custom/battle-art.mjs":"9AYqsVObdQIqOYnrYrQZFx2uiIfxKfsEcPF9RP56pEw=","custom/adventure-core.mjs":"SpEie0sr6DZh2TLdQeTqNViawPP37Zzv+84hlLQ6Lqs=","custom/adventure.mjs":"vGSsapGW7wlTwz1b08699Y+jME08mgC80dbWmVjj8Vk=","custom/adventure.css":"any1QtFoIsCI/d/tEgElYj1kIk5ZTVk7dlEQfzwSzrI=","custom/companions-core.mjs":"z2ohKc8T2MyfvRIrnJDeElRToDSQsDsrQYWeaef25MI=","custom/companions.mjs":"/XQbxL2ofmAf4HabG+LQPTt4ypEKSNLV4l9IBQQIro8=","custom/companions.css":"B0RBPrhKmXt9zpe/WOTnjjwtXO4Zwqi506G6AyPwJLE=","custom/experience-core.mjs":"Jd0WbLdSberNooTiV4oi7JnYgbBWm1+ugOuPimrmViQ=","custom/experience.mjs":"p5kLQE/iEJ6m8bSW5b6HqR5ZOwk8DoCRCycB7y1+ngI=","custom/experience.css":"2dw9tpKsW1N8CiLBtVeS5fLOWU4KDb6RykuK6ZI/k6U=","custom/skill-respec-core.mjs":"QHDCG5SUkVY/n5+gOGVvpn34V22hvSgtIRS4gdUNe0g=","custom/skill-respec.mjs":"8vSbYE7dtPWL3mQBZPOz2VXCiYqw5n4lknx1a92RZHI=","custom/skill-kit-core.mjs":"xYCdjsG4HYhGmoPDSvF8uDN/4ODdltHrNs3PVLBKfOw=","custom/skill-kit.mjs":"YaH0wQgvyn8A6z4qsLU2iX2K0BSS0CKRKJWEFzYSXws=","custom/boss-trial.mjs":"7r3SdukLZJh4QmMT4W3xqtF0GR2whSAMSAkMogXDFKw=","custom/boss-trial.css":"4uwMvLU6a5yZfBH8RAC7W2ejtQORG5AZcoy36s+/bao=","custom/farm-qol-core.mjs":"zRxtRUmbccV21SZFI+hAwb4e6sDImyiaR//5joEiPzs=","custom/gear-sync-core.mjs":"XsIAK0tVICertPU3kfJoaDL+eJ6wauTd0/3CbbCeK7Q="};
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
    const urls = [...new Set(d.urls)].filter((u) => typeof u === 'string' && u.startsWith(SCOPE.origin + SCOPE.pathname + 'assets/'));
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

// Share identical concurrent asset reads. Each consumer owns its response body.
const assetReads = new Map();
async function cacheFirst(req, cacheName, version) {
  const key = req.url;
  const active = assetReads.get(key);
  if (active) return (await active).clone();
  const pending = readAsset(req, cacheName, version);
  assetReads.set(key, pending);
  try { return await pending; }
  finally { assetReads.delete(key); }
}

async function readAsset(req, cacheName, version) {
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
