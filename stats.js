/* Queen contiguity weights, Moran's I and LISA computed in the browser.
   Same algorithm as the Python reference used to build the published figures. */
(function (root) {
  'use strict';

  function vertices(geom) {
    var out = Object.create(null);
    function walk(c) {
      if (typeof c[0] === 'number') {
        out[c[0].toFixed(4) + ',' + c[1].toFixed(4)] = 1;
      } else {
        for (var i = 0; i < c.length; i++) walk(c[i]);
      }
    }
    walk(geom.coordinates);
    return out;
  }

  function buildWeights(units) {
    var verts = {}, i, j, a, b, ka, kb, shared;
    for (i = 0; i < units.length; i++) verts[units[i].code] = vertices(units[i].geometry);
    var nb = {};
    for (i = 0; i < units.length; i++) nb[units[i].code] = [];
    for (i = 0; i < units.length; i++) {
      a = units[i].code; ka = Object.keys(verts[a]);
      for (j = i + 1; j < units.length; j++) {
        b = units[j].code; kb = verts[b]; shared = false;
        for (var k = 0; k < ka.length; k++) {
          if (kb[ka[k]]) { shared = true; break; }
        }
        if (shared) { nb[a].push(b); nb[b].push(a); }
      }
    }
    return nb;
  }

  // deterministic PRNG so every visitor sees the same p-values
  function mulberry32(seed) {
    var t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function moran(values, nb, codes, permutations, seed) {
    var n = values.length, i, j, k;
    var mean = 0;
    for (i = 0; i < n; i++) mean += values[i];
    mean /= n;
    var z = values.map(function (v) { return v - mean; });
    var idx = {};
    for (i = 0; i < n; i++) idx[codes[i]] = i;

    // row-standardised weights
    var W = [];
    for (i = 0; i < n; i++) W.push(new Array(n).fill(0));
    var rowSum = new Array(n).fill(0);
    for (i = 0; i < n; i++) {
      var list = nb[codes[i]];
      for (k = 0; k < list.length; k++) {
        j = idx[list[k]];
        if (j === undefined) continue;
        W[i][j] = 1;
        rowSum[i] += 1;
      }
    }
    var rs = [];
    for (i = 0; i < n; i++) {
      rs.push(W[i].map(function (w) { return rowSum[i] ? w / rowSum[i] : 0; }));
    }

    function lagOf(vec) {
      var out = new Array(n).fill(0), a, b, s;
      for (a = 0; a < n; a++) {
        s = 0;
        for (b = 0; b < n; b++) if (rs[a][b]) s += rs[a][b] * vec[b];
        out[a] = s;
      }
      return out;
    }
    function stat(vec) {
      var lag = lagOf(vec), num = 0, den = 0, a;
      for (a = 0; a < n; a++) { num += vec[a] * lag[a]; den += vec[a] * vec[a]; }
      return den ? num / den : NaN;
    }

    var I = stat(z);
    var rnd = mulberry32(seed || 12345);
    var perm = permutations || 999;
    var count = 0, order, ii, jj, kk, pp;
    for (pp = 0; pp < perm; pp++) {
      order = values.slice();
      for (ii = n - 1; ii > 0; ii--) {
        jj = Math.floor(rnd() * (ii + 1));
        kk = order[ii]; order[ii] = order[jj]; order[jj] = kk;
      }
      var zp = order.map(function (v) { return v - mean; });
      if (Math.abs(stat(zp)) >= Math.abs(I)) count++;
    }
    return { I: I, p: (count + 1) / (perm + 1), n: n, z: z, rs: rs, lag: lagOf(z), mean: mean };
  }

  function lisa(res, nb, codes, permutations, seed) {
    var n = res.z.length, i, j, k, idx = {};
    for (i = 0; i < n; i++) idx[codes[i]] = i;
    var lag = res.lag, out = {};
    var rnd = mulberry32(seed || 20241212);
    var perm = permutations || 999;
    for (i = 0; i < n; i++) {
      var list = nb[codes[i]] || [];
      var k2 = list.length;
      var obs = res.z[i] * lag[i];
      var others = [];
      for (j = 0; j < n; j++) if (j !== i) others.push(j);
      var count = 0;
      if (k2) {
        for (var p = 0; p < perm; p++) {
          // resample which observations act as neighbours, as esda does
          var pool = others.slice(), sum = 0;
          for (var q = 0; q < k2; q++) {
            var pick = Math.floor(rnd() * pool.length);
            sum += res.z[pool[pick]];
            pool.splice(pick, 1);
          }
          if (Math.abs(res.z[i] * (sum / k2)) >= Math.abs(obs)) count++;
        }
      }
      var quad = (res.z[i] > 0 && lag[i] > 0) ? 1 : (res.z[i] < 0 && lag[i] > 0) ? 2 : (res.z[i] < 0 && lag[i] < 0) ? 3 : 4;
      out[codes[i]] = { p: (count + 1) / (perm + 1), quad: quad, Ii: obs };
    }
    return out;
  }

  var api = { buildWeights: buildWeights, moran: moran, lisa: lisa };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WHEAT_STATS = api;
})(typeof window !== 'undefined' ? window : globalThis);
