
import type {
  DSAProblem,
  DSADifficulty,
} from "../types/dsa";

function problem(
  id: number,
  title: string,
  slug: string,
  difficulty: DSADifficulty,
  topicIds: string[]
): DSAProblem {
  return {
    id: String(id),
    title,
    slug,
    difficulty,
    topicIds,
    url: `https://leetcode.com/problems/${slug}/`,
  };
}

export const dsaProblems: DSAProblem[] = [

  // COMPLEXITY AND ARRAYS

  problem(1, "Two Sum", "two-sum", "easy",
    ["arrays", "hashing", "complexity"]),

  problem(217, "Contains Duplicate", "contains-duplicate", "easy",
    ["arrays", "hashing", "complexity"]),

  problem(283, "Move Zeroes", "move-zeroes", "easy",
    ["arrays", "two-pointers"]),

  problem(88, "Merge Sorted Array", "merge-sorted-array", "easy",
    ["arrays", "two-pointers", "sorting"]),

  problem(26, "Remove Duplicates from Sorted Array",
    "remove-duplicates-from-sorted-array", "easy",
    ["arrays", "two-pointers"]),

  problem(121, "Best Time to Buy and Sell Stock",
    "best-time-to-buy-and-sell-stock", "easy",
    ["arrays", "dynamic-programming"]),

  problem(53, "Maximum Subarray", "maximum-subarray", "medium",
    ["arrays", "dynamic-programming"]),

  problem(238, "Product of Array Except Self",
    "product-of-array-except-self", "medium",
    ["arrays", "prefix-sum", "complexity"]),

  problem(189, "Rotate Array", "rotate-array", "medium",
    ["arrays", "two-pointers"]),

  problem(41, "First Missing Positive",
    "first-missing-positive", "hard",
    ["arrays", "hashing", "complexity"]),

  // MATHEMATICS

  problem(9, "Palindrome Number", "palindrome-number", "easy",
    ["mathematics"]),

  problem(69, "Sqrt(x)", "sqrtx", "easy",
    ["mathematics", "searching"]),

  problem(202, "Happy Number", "happy-number", "easy",
    ["mathematics", "hashing"]),

  problem(204, "Count Primes", "count-primes", "medium",
    ["mathematics"]),

  problem(50, "Pow(x, n)", "powx-n", "medium",
    ["mathematics", "recursion"]),

  // RECURSION

  problem(509, "Fibonacci Number", "fibonacci-number", "easy",
    ["recursion", "dynamic-programming", "mathematics"]),

  problem(21, "Merge Two Sorted Lists",
    "merge-two-sorted-lists", "easy",
    ["recursion", "linked-lists"]),

  problem(206, "Reverse Linked List",
    "reverse-linked-list", "easy",
    ["recursion", "linked-lists"]),

  problem(24, "Swap Nodes in Pairs",
    "swap-nodes-in-pairs", "medium",
    ["recursion", "linked-lists"]),

  // BIT MANIPULATION

  problem(136, "Single Number", "single-number", "easy",
    ["bit-manipulation"]),

  problem(191, "Number of 1 Bits", "number-of-1-bits", "easy",
    ["bit-manipulation"]),

  problem(231, "Power of Two", "power-of-two", "easy",
    ["bit-manipulation", "mathematics"]),

  problem(338, "Counting Bits", "counting-bits", "easy",
    ["bit-manipulation", "dynamic-programming"]),

  problem(137, "Single Number II", "single-number-ii", "medium",
    ["bit-manipulation"]),

  // STRINGS

  problem(344, "Reverse String", "reverse-string", "easy",
    ["strings", "two-pointers"]),

  problem(125, "Valid Palindrome", "valid-palindrome", "easy",
    ["strings", "two-pointers"]),

  problem(242, "Valid Anagram", "valid-anagram", "easy",
    ["strings", "hashing", "sorting"]),

  problem(14, "Longest Common Prefix",
    "longest-common-prefix", "easy",
    ["strings", "tries"]),

  problem(49, "Group Anagrams", "group-anagrams", "medium",
    ["strings", "hashing", "sorting"]),

  problem(5, "Longest Palindromic Substring",
    "longest-palindromic-substring", "medium",
    ["strings", "dynamic-programming"]),

  problem(72, "Edit Distance", "edit-distance", "medium",
    ["strings", "dynamic-programming"]),

  // LINKED LISTS

  problem(141, "Linked List Cycle", "linked-list-cycle", "easy",
    ["linked-lists", "two-pointers"]),

  problem(876, "Middle of the Linked List",
    "middle-of-the-linked-list", "easy",
    ["linked-lists", "two-pointers"]),

  problem(2, "Add Two Numbers", "add-two-numbers", "medium",
    ["linked-lists", "recursion"]),

  problem(19, "Remove Nth Node From End of List",
    "remove-nth-node-from-end-of-list", "medium",
    ["linked-lists", "two-pointers"]),

  problem(25, "Reverse Nodes in k-Group",
    "reverse-nodes-in-k-group", "hard",
    ["linked-lists", "recursion"]),

  // STACKS

  problem(20, "Valid Parentheses", "valid-parentheses", "easy",
    ["stacks", "strings"]),

  problem(496, "Next Greater Element I",
    "next-greater-element-i", "easy",
    ["stacks"]),

  problem(155, "Min Stack", "min-stack", "medium",
    ["stacks"]),

  problem(739, "Daily Temperatures",
    "daily-temperatures", "medium",
    ["stacks"]),

  problem(84, "Largest Rectangle in Histogram",
    "largest-rectangle-in-histogram", "hard",
    ["stacks"]),

  // QUEUES

  problem(232, "Implement Queue using Stacks",
    "implement-queue-using-stacks", "easy",
    ["queues", "stacks"]),

  problem(225, "Implement Stack using Queues",
    "implement-stack-using-queues", "easy",
    ["queues", "stacks"]),

  problem(622, "Design Circular Queue",
    "design-circular-queue", "medium",
    ["queues"]),

  problem(239, "Sliding Window Maximum",
    "sliding-window-maximum", "hard",
    ["queues", "sliding-window", "heaps"]),

  // HASHING

  problem(383, "Ransom Note", "ransom-note", "easy",
    ["hashing", "strings"]),

  problem(128, "Longest Consecutive Sequence",
    "longest-consecutive-sequence", "medium",
    ["hashing", "arrays", "disjoint-set"]),

  // SEARCHING

  problem(704, "Binary Search", "binary-search", "easy",
    ["searching", "complexity"]),

  problem(35, "Search Insert Position",
    "search-insert-position", "easy",
    ["searching"]),

  problem(33, "Search in Rotated Sorted Array",
    "search-in-rotated-sorted-array", "medium",
    ["searching", "arrays"]),

  problem(34, "Find First and Last Position of Element in Sorted Array",
    "find-first-and-last-position-of-element-in-sorted-array", "medium",
    ["searching"]),

  problem(4, "Median of Two Sorted Arrays",
    "median-of-two-sorted-arrays", "hard",
    ["searching", "arrays"]),

  // SORTING

  problem(912, "Sort an Array", "sort-an-array", "medium",
    ["sorting", "arrays"]),

  problem(75, "Sort Colors", "sort-colors", "medium",
    ["sorting", "two-pointers"]),

  problem(56, "Merge Intervals", "merge-intervals", "medium",
    ["sorting", "arrays"]),

  problem(315, "Count of Smaller Numbers After Self",
    "count-of-smaller-numbers-after-self", "hard",
    ["sorting", "segment-trees"]),

  // TWO POINTERS

  problem(15, "3Sum", "3sum", "medium",
    ["two-pointers", "arrays", "sorting"]),

  problem(11, "Container With Most Water",
    "container-with-most-water", "medium",
    ["two-pointers", "greedy"]),

  problem(167, "Two Sum II - Input Array Is Sorted",
    "two-sum-ii-input-array-is-sorted", "medium",
    ["two-pointers", "searching"]),

  problem(42, "Trapping Rain Water",
    "trapping-rain-water", "hard",
    ["two-pointers", "arrays", "stacks"]),

  // SLIDING WINDOW

  problem(643, "Maximum Average Subarray I",
    "maximum-average-subarray-i", "easy",
    ["sliding-window"]),

  problem(3, "Longest Substring Without Repeating Characters",
    "longest-substring-without-repeating-characters", "medium",
    ["sliding-window", "strings", "hashing"]),

  problem(424, "Longest Repeating Character Replacement",
    "longest-repeating-character-replacement", "medium",
    ["sliding-window", "strings"]),

  problem(76, "Minimum Window Substring",
    "minimum-window-substring", "hard",
    ["sliding-window", "strings", "hashing"]),

  // PREFIX SUM

  problem(1480, "Running Sum of 1d Array",
    "running-sum-of-1d-array", "easy",
    ["prefix-sum", "arrays"]),

  problem(724, "Find Pivot Index", "find-pivot-index", "easy",
    ["prefix-sum", "arrays"]),

  problem(560, "Subarray Sum Equals K",
    "subarray-sum-equals-k", "medium",
    ["prefix-sum", "hashing"]),

  // BACKTRACKING

  problem(78, "Subsets", "subsets", "medium",
    ["backtracking", "recursion", "bit-manipulation"]),

  problem(46, "Permutations", "permutations", "medium",
    ["backtracking"]),

  problem(39, "Combination Sum", "combination-sum", "medium",
    ["backtracking"]),

  problem(79, "Word Search", "word-search", "medium",
    ["backtracking", "strings"]),

  problem(51, "N-Queens", "n-queens", "hard",
    ["backtracking"]),

  problem(37, "Sudoku Solver", "sudoku-solver", "hard",
    ["backtracking"]),

  // BINARY TREES

  problem(104, "Maximum Depth of Binary Tree",
    "maximum-depth-of-binary-tree", "easy",
    ["binary-trees"]),

  problem(226, "Invert Binary Tree",
    "invert-binary-tree", "easy",
    ["binary-trees"]),

  problem(94, "Binary Tree Inorder Traversal",
    "binary-tree-inorder-traversal", "easy",
    ["binary-trees", "stacks"]),

  problem(102, "Binary Tree Level Order Traversal",
    "binary-tree-level-order-traversal", "medium",
    ["binary-trees", "queues"]),

  problem(124, "Binary Tree Maximum Path Sum",
    "binary-tree-maximum-path-sum", "hard",
    ["binary-trees", "dynamic-programming"]),

  // BINARY SEARCH TREES

  problem(700, "Search in a Binary Search Tree",
    "search-in-a-binary-search-tree", "easy",
    ["bst"]),

  problem(701, "Insert into a Binary Search Tree",
    "insert-into-a-binary-search-tree", "medium",
    ["bst"]),

  problem(98, "Validate Binary Search Tree",
    "validate-binary-search-tree", "medium",
    ["bst"]),

  problem(230, "Kth Smallest Element in a BST",
    "kth-smallest-element-in-a-bst", "medium",
    ["bst"]),

  // HEAPS

  problem(1046, "Last Stone Weight",
    "last-stone-weight", "easy",
    ["heaps"]),

  problem(215, "Kth Largest Element in an Array",
    "kth-largest-element-in-an-array", "medium",
    ["heaps", "sorting"]),

  problem(347, "Top K Frequent Elements",
    "top-k-frequent-elements", "medium",
    ["heaps", "hashing"]),

  problem(23, "Merge k Sorted Lists",
    "merge-k-sorted-lists", "hard",
    ["heaps", "linked-lists"]),

  problem(295, "Find Median from Data Stream",
    "find-median-from-data-stream", "hard",
    ["heaps"]),

  // TRIES

  problem(208, "Implement Trie (Prefix Tree)",
    "implement-trie-prefix-tree", "medium",
    ["tries"]),

  problem(211, "Design Add and Search Words Data Structure",
    "design-add-and-search-words-data-structure", "medium",
    ["tries"]),

  problem(212, "Word Search II", "word-search-ii", "hard",
    ["tries", "backtracking"]),

  // GRAPHS

  problem(1971, "Find if Path Exists in Graph",
    "find-if-path-exists-in-graph", "easy",
    ["graphs", "disjoint-set"]),

  problem(733, "Flood Fill", "flood-fill", "easy",
    ["graphs"]),

  problem(200, "Number of Islands", "number-of-islands", "medium",
    ["graphs", "disjoint-set"]),

  problem(133, "Clone Graph", "clone-graph", "medium",
    ["graphs"]),

  problem(207, "Course Schedule", "course-schedule", "medium",
    ["graphs"]),

  problem(127, "Word Ladder", "word-ladder", "hard",
    ["graphs"]),

  // GREEDY ALGORITHMS

  problem(455, "Assign Cookies", "assign-cookies", "easy",
    ["greedy", "sorting"]),

  problem(55, "Jump Game", "jump-game", "medium",
    ["greedy", "dynamic-programming"]),

  problem(45, "Jump Game II", "jump-game-ii", "medium",
    ["greedy", "dynamic-programming"]),

  problem(134, "Gas Station", "gas-station", "medium",
    ["greedy"]),

  problem(135, "Candy", "candy", "hard",
    ["greedy"]),

  // DYNAMIC PROGRAMMING

  problem(70, "Climbing Stairs", "climbing-stairs", "easy",
    ["dynamic-programming"]),

  problem(198, "House Robber", "house-robber", "medium",
    ["dynamic-programming"]),

  problem(322, "Coin Change", "coin-change", "medium",
    ["dynamic-programming"]),

  problem(300, "Longest Increasing Subsequence",
    "longest-increasing-subsequence", "medium",
    ["dynamic-programming", "searching"]),

  problem(1143, "Longest Common Subsequence",
    "longest-common-subsequence", "medium",
    ["dynamic-programming"]),

  problem(312, "Burst Balloons", "burst-balloons", "hard",
    ["dynamic-programming"]),

  // DISJOINT SET UNION

  problem(547, "Number of Provinces",
    "number-of-provinces", "medium",
    ["disjoint-set", "graphs"]),

  problem(684, "Redundant Connection",
    "redundant-connection", "medium",
    ["disjoint-set", "graphs"]),

  problem(721, "Accounts Merge", "accounts-merge", "medium",
    ["disjoint-set", "graphs"]),

  // SEGMENT TREES

  problem(307, "Range Sum Query - Mutable",
    "range-sum-query-mutable", "medium",
    ["segment-trees"]),

  problem(218, "The Skyline Problem",
    "the-skyline-problem", "hard",
    ["segment-trees", "heaps"]),

  problem(327, "Count of Range Sum",
    "count-of-range-sum", "hard",
    ["segment-trees", "prefix-sum"]),

  // ADVANCED GRAPH ALGORITHMS

  problem(743, "Network Delay Time",
    "network-delay-time", "medium",
    ["advanced-graphs", "graphs"]),

  problem(787, "Cheapest Flights Within K Stops",
    "cheapest-flights-within-k-stops", "medium",
    ["advanced-graphs", "graphs"]),

  problem(1584, "Min Cost to Connect All Points",
    "min-cost-to-connect-all-points", "medium",
    ["advanced-graphs", "disjoint-set"]),

  problem(1192, "Critical Connections in a Network",
    "critical-connections-in-a-network", "hard",
    ["advanced-graphs", "graphs"]),

];

// GET PROBLEMS FOR THE CURRENT TOPIC ONLY

export function getDSAProblemsByTopic(
  topicId: string
): DSAProblem[] {

  return dsaProblems.filter(
    (problem) =>
      problem.topicIds.includes(topicId)
  );
}

// GET PROBLEMS BY DIFFICULTY

export function getDSAProblemsByDifficulty(
  difficulty: DSADifficulty
): DSAProblem[] {

  return dsaProblems.filter(
    (problem) =>
      problem.difficulty === difficulty
  );
}

// GET INDIVIDUAL PROBLEM

export function getDSAProblem(
  problemId: string
): DSAProblem | undefined {

  return dsaProblems.find(
    (problem) =>
      problem.id === problemId
  );
}
