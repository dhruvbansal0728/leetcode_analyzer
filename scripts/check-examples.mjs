// Optional developer check. Only the five reviewed, repository-owned fixtures are compiled.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const fixture = (slug) =>
  JSON.parse(readFileSync(new URL('../src/catalog/' + slug + '.json', import.meta.url)))
const two = fixture('two-sum')
const majority = fixture('majority-element')
const program = `
#include <cassert>
#include <map>
#include <optional>
#include <unordered_map>
#include <vector>
namespace pair_loop { ${two.example} }
namespace hash_lookup { ${two.solution} }
namespace count_keys { ${majority.example} }
namespace voting { ${majority.solution} }
namespace checked { ${majority.verified} }
int main() {
  using V = std::vector<int>;
  for (auto solve : {pair_loop::twoSum, hash_lookup::twoSum}) {
    assert(solve({4,1,4}, 8) == V({0,2}));
    assert(solve({9,-3,5,2}, -1) == V({1,3}));
    assert(solve({4}, 8).empty());
    // A single returned pair cannot enumerate every valid pair.
    assert(solve({1,1,1}, 2).size() == 2);
  }
  for (auto solve : {count_keys::majorityElement, voting::majorityElement}) {
    assert(solve({7,3,3,7,7}) == 7);
    assert(solve({-42}) == -42);
  }
  const V noMajority{1,1,2,2,3};
  assert(voting::majorityElement(noMajority) == 3);
  assert(!checked::majorityElement(noMajority));
  assert(!checked::majorityElement({}));
  assert(checked::majorityElement({2,2,1}) == 2);
}
`
const dir = mkdtempSync(join(tmpdir(), 'tlescope-fixtures-'))
try {
  const file = join(dir, 'catalog.cpp')
  const output = join(dir, process.platform === 'win32' ? 'check.exe' : 'check')
  writeFileSync(file, program)
  execFileSync(process.env.CXX || 'g++', ['-std=c++17', file, '-o', output], { stdio: 'inherit' })
  execFileSync(output, [], { stdio: 'inherit', timeout: 5000 })
  console.log('All five C++17 catalog examples passed.')
} finally {
  rmSync(dir, { recursive: true })
}
