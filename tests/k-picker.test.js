// node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { byAddress } from "../vscode-layout/mods/k-picker/address.js";

test("byAddress:位址的一部分、別台的完整位址、這台的 <機器>/位址", () => {
  assert.equal(byAddress("t10t", "t10t"), true);
  assert.equal(byAddress("t10t", "T10"), true, "不分大小寫、一部分也算");
  assert.equal(byAddress("laptop/t1g", "laptop/t1g"), true);
  assert.equal(byAddress("laptop/t1g", "t1g"), true);
  assert.equal(byAddress("t10t", "back/t10t"), true, "這台的:不知道別台叫這台什麼,斜線前面不管");
  assert.equal(byAddress("laptop/t1g", "back/t1g"), false, "別台的要對上機器名");
  assert.equal(byAddress("t10t", "back/"), false);
  assert.equal(byAddress("t10t", ""), false);
  assert.equal(byAddress("t10t", "my app"), false, "有空白的是名字,不是位址");
  assert.equal(byAddress(null, "t1"), false);
});
