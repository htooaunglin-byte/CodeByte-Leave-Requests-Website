import assert from "node:assert/strict";
import { test } from "node:test";
import { applyGroupChange as change, directoryLeadershipRank, directoryGroupId, directorySection, directorySectionName, emptyEmployeeGrouping, readEmployeeGrouping, sortDirectoryMembers } from "../src/employeeGroups";
const leader = { id: "leader", name: "Samson Paing Minn", email: "samson@code-byte.io" };
const ju = { id: "ju", name: "Ju Zaw", email: "ju.zaw@code-byte.io" };
const ye = { id: "ye", name: "Ye Htet Zaw", email: "yehtet.zaw@code-byte.io" };
const a = { id: "a", name: "Alpha", email: "a@example.com" };
const b = { id: "b", name: "Beta", email: "b@example.com" };
const c = { id: "c", name: "Carbon", email: "carbon@example.com" };
const create = () => change(change(emptyEmployeeGrouping(), {type:"create", id:"g1", name:"Cohort 1"}), {type:"create", id:"g2", name:"Cohort 2"});
test("only the exact three leadership emails are pinned", () => {
  assert.equal(directoryLeadershipRank(leader), 1); assert.equal(directoryLeadershipRank(ju), 2); assert.equal(directoryLeadershipRank(ye), 3);
  assert.equal(directoryLeadershipRank(c), 100); assert.equal(directoryLeadershipRank({email:"samson@example.com"}),100);
  assert.equal(directoryLeadershipRank({email:" IVAN@CODE-BYTE.IO "}),100);
  assert.equal(directoryLeadershipRank({email:" JU.ZAW@CODE-BYTE.IO "}),2);
  assert.deepEqual(sortDirectoryMembers([c,b,ye,a,ju,leader], emptyEmployeeGrouping()).map(m=>m.id), ["leader","ju","ye","a","b","c"]);
});
test("create, rename, reorder and stable assignments", () => {
  let g = create(); g = change(g, {type:"assign", ids:[a.id,b.id], groupId:"g1"}); g = change(g, {type:"assign", ids:[c.id], groupId:"g2"});
  const before = JSON.stringify(g); const updated = change(g, {type:"rename",id:"g1",name:" First cohort "});
  assert.equal(JSON.stringify(g),before); assert.equal(directoryGroupId(a,updated),"g1"); assert.equal(directorySectionName(directorySection(a,updated),updated),"First cohort");
  g = change(updated, {type:"move",id:"g2",direction:-1});
  assert.deepEqual(sortDirectoryMembers([a,b,c,leader],g).map(m=>m.id),["leader","c","a","b"]);
});
test("move, unassign, delete and recreate never affect employee records", () => {
  let g = change(create(), {type:"assign", ids:[a.id,b.id],groupId:"g1"});
  g = change(g,{type:"assign", ids:[b.id],groupId:"g2"}); assert.equal(directoryGroupId(b,g),"g2");
  g = change(g,{type:"delete",id:"g1"}); assert.equal(directorySection(a,g),"ungrouped"); assert.equal(directorySection(b,g),"group:g2"); assert.equal(Object.hasOwn(g.assignments,a.id),false);
  g = change(g,{type:"create",id:"g3",name:"Cohort 1"}); assert.equal(directorySection(a,g),"ungrouped");
  g = change(g,{type:"assign",ids:[b.id],groupId:null}); assert.equal(directorySection(b,g),"ungrouped"); assert.deepEqual(g.assignments,{});
});
test("duplicate, reserved, blank and missing group names or destinations rejected", () => {
  const g = create();
  assert.throws(()=>change(g,{type:"create",id:"x",name:" COHORT 1 "}),/already exists/);
  assert.throws(()=>change(g,{type:"rename",id:"g2",name:"Cohort 1"}),/already exists/);
  assert.throws(()=>change(g,{type:"create",id:"x",name:"Ungrouped"}),/reserved/);
  assert.throws(()=>change(g,{type:"create",id:"x",name:"   "}),/characters/);
  assert.throws(()=>change(g,{type:"assign",ids:[a.id],groupId:"missing"}),/no longer exists/);
});
test("invalid settings rejected and leader assignments never change directory placement", () => {
  assert.throws(()=>readEmployeeGrouping({groups:[],assignments:[]}),/Invalid/);
  assert.throws(()=>readEmployeeGrouping({groups:[{id:"g",name:"One"},{id:"g",name:"Two"}],assignments:{}}),/Invalid/);
  const g = create(); g.assignments[leader.id] = "g1"; g.assignments[a.id] = "missing";
  assert.equal(directorySection(leader,g),"leadership"); assert.equal(directoryGroupId(leader,g),null); assert.equal(directorySection(a,g),"ungrouped");
  assert.deepEqual(readEmployeeGrouping(g),g);
});
test("drag reorder moves a group to the target position without changing membership", () => {
  let g=change(create(),{type:"create",id:"g3",name:"Cohort 3"});
  g=change(g,{type:"assign",ids:[a.id],groupId:"g1"});
  const reordered=change(g,{type:"reorder",id:"g1",targetId:"g3"});
  assert.deepEqual(reordered.groups.map(g=>g.id),["g2","g3","g1"]);
  assert.equal(directoryGroupId(a,reordered),"g1");
  assert.deepEqual(g.groups.map(g=>g.id),["g1","g2","g3"]);
  assert.deepEqual(change(reordered,{type:"reorder",id:"g1",targetId:"g2"}).groups.map(g=>g.id),["g1","g2","g3"]);
  assert.throws(()=>change(g,{type:"reorder",id:"g1",targetId:"gone"}),/destination/);
});
