
import type {
  DSAConcept,
  DSATopic,
  DSAModule,
  DSADifficulty,
  DSALevel,
} from "../types/dsa";

// CREATE INDIVIDUAL CONCEPTS

function createTopic(
  id: string,
  title: string,
  description: string,
  conceptTitles: string[],
  difficulty: DSADifficulty = "easy"
): DSATopic {
  return {
    id,
    title,
    description,

    concepts: conceptTitles.map(
      (conceptTitle, index) => ({
        id: `${id}-${index + 1}`,

        title: conceptTitle,

        description:
          `Understand and practise ${conceptTitle} ` +
          `as part of ${title}.`,

        difficulty,

        estimatedMinutes:
          difficulty === "easy"
            ? 25
            : difficulty === "medium"
              ? 40
              : 55,

        prerequisites: [],

        youtubeQuery:
          `Data structures and algorithms ${conceptTitle} tutorial`,
      })
    ),
  };
}

const modules: DSAModule[] = [

  // LEVEL 1 — FOUNDATIONS

  {
    id: "foundations",

    title: "DSA Foundations",

    description:
      "Build essential mathematical and algorithmic foundations.",

    level: "foundation",

    color: "#22c55e",

    topics: [

      createTopic(
        "complexity",
        "Time and Space Complexity",
        "Understand algorithm efficiency.",
        [
          "Introduction to Algorithms",
          "Time Complexity",
          "Space Complexity",
          "Big O Notation",
          "Big Omega Notation",
          "Big Theta Notation",
          "Best, Average and Worst Cases",
          "Complexity of Loops",
          "Complexity of Recursive Algorithms",
          "Amortized Analysis",
        ]
      ),

      createTopic(
        "mathematics",
        "Mathematics",
        "Mathematical concepts for problem solving.",
        [
          "Basic Number Theory",
          "Prime Numbers",
          "Factors and Divisors",
          "GCD and LCM",
          "Euclidean Algorithm",
          "Sieve of Eratosthenes",
          "Modular Arithmetic",
          "Fast Exponentiation",
          "Permutations and Combinations",
        ]
      ),

      createTopic(
        "recursion",
        "Recursion",
        "Learn recursive problem solving.",
        [
          "Introduction to Recursion",
          "Base Case and Recursive Case",
          "Call Stack",
          "Recursive Factorial",
          "Fibonacci Recursion",
          "Recursion Trees",
          "Multiple Recursive Calls",
          "Recursive Array Problems",
          "Recursive String Problems",
        ]
      ),

      createTopic(
        "bit-manipulation",
        "Bit Manipulation",
        "Solve problems using binary operations.",
        [
          "Binary Number System",
          "AND OR and XOR",
          "Left and Right Shift",
          "Set Clear and Toggle Bits",
          "Check Odd or Even",
          "Count Set Bits",
          "Power of Two",
          "Single Number Problems",
        ]
      ),

    ],
  },

  // LEVEL 2 — LINEAR DATA STRUCTURES

  {
    id: "linear-structures",

    title: "Linear Data Structures",

    description:
      "Understand sequential data organization.",

    level: "beginner",

    color: "#3b82f6",

    topics: [

      createTopic(
        "arrays",
        "Arrays",
        "Master array operations and problem solving.",
        [
          "Introduction to Arrays",
          "Array Traversal",
          "Insertion and Deletion",
          "Minimum and Maximum",
          "Second Largest Element",
          "Array Reversal",
          "Array Rotation",
          "Remove Duplicates",
          "Merge Sorted Arrays",
          "Missing Number",
          "Move Zeroes",
          "Maximum Subarray",
          "Kadane's Algorithm",
          "Two Dimensional Arrays",
          "Matrix Traversal",
        ]
      ),

      createTopic(
        "strings",
        "Strings",
        "Learn text-based algorithms.",
        [
          "String Fundamentals",
          "String Traversal",
          "String Reversal",
          "Palindrome Checking",
          "Character Frequency",
          "Anagrams",
          "Longest Common Prefix",
          "Substring Problems",
          "String Compression",
          "Pattern Matching",
          "KMP Algorithm",
          "Rabin Karp Algorithm",
        ]
      ),

      createTopic(
        "linked-lists",
        "Linked Lists",
        "Learn pointer-based data structures.",
        [
          "Singly Linked Lists",
          "Linked List Traversal",
          "Insertion in Linked Lists",
          "Deletion in Linked Lists",
          "Reverse Linked List",
          "Middle of Linked List",
          "Cycle Detection",
          "Floyd's Cycle Detection",
          "Merge Two Sorted Lists",
          "Doubly Linked Lists",
          "Circular Linked Lists",
          "Intersection of Linked Lists",
        ]
      ),

      createTopic(
        "stacks",
        "Stacks",
        "Master last-in first-out structures.",
        [
          "Stack Fundamentals",
          "Stack Using Arrays",
          "Stack Using Linked Lists",
          "Valid Parentheses",
          "Infix Postfix and Prefix",
          "Expression Evaluation",
          "Minimum Stack",
          "Monotonic Stack",
          "Next Greater Element",
          "Largest Rectangle in Histogram",
        ]
      ),

      createTopic(
        "queues",
        "Queues",
        "Master first-in first-out structures.",
        [
          "Queue Fundamentals",
          "Queue Using Arrays",
          "Queue Using Linked Lists",
          "Circular Queue",
          "Deque",
          "Queue Using Stacks",
          "Stack Using Queues",
          "Monotonic Queue",
          "Sliding Window Maximum",
        ]
      ),

      createTopic(
        "hashing",
        "Hashing",
        "Learn efficient lookup techniques.",
        [
          "Introduction to Hashing",
          "Hash Functions",
          "Hash Maps",
          "Hash Sets",
          "Hash Collisions",
          "Frequency Counting",
          "Two Sum Pattern",
          "Group Anagrams",
          "Longest Consecutive Sequence",
        ]
      ),

    ],
  },

  // LEVEL 3 — PROBLEM-SOLVING PATTERNS

  {
    id: "problem-solving",

    title: "Problem-Solving Patterns",

    description:
      "Learn reusable strategies for solving coding problems.",

    level: "intermediate",

    color: "#a855f7",

    topics: [

      createTopic(
        "searching",
        "Searching Algorithms",
        "Find elements and search solution spaces.",
        [
          "Linear Search",
          "Binary Search",
          "Recursive Binary Search",
          "Lower Bound and Upper Bound",
          "First and Last Occurrence",
          "Search in Rotated Sorted Array",
          "Binary Search on Answer",
          "Peak Element",
          "Search in Sorted Matrix",
        ],
        "medium"
      ),

      createTopic(
        "sorting",
        "Sorting Algorithms",
        "Understand data ordering algorithms.",
        [
          "Bubble Sort",
          "Selection Sort",
          "Insertion Sort",
          "Merge Sort",
          "Quick Sort",
          "Heap Sort",
          "Counting Sort",
          "Radix Sort",
          "Bucket Sort",
          "Sorting Algorithm Comparison",
        ],
        "medium"
      ),

      createTopic(
        "two-pointers",
        "Two Pointers",
        "Reduce unnecessary nested loops.",
        [
          "Two Pointer Fundamentals",
          "Opposite Direction Pointers",
          "Same Direction Pointers",
          "Pair Sum Problems",
          "Three Sum Problems",
          "Container With Most Water",
          "Fast and Slow Pointers",
          "Trapping Rain Water",
        ],
        "medium"
      ),

      createTopic(
        "sliding-window",
        "Sliding Window",
        "Solve contiguous sequence problems.",
        [
          "Fixed Size Sliding Window",
          "Variable Size Sliding Window",
          "Maximum Sum Subarray",
          "Longest Substring Without Repetition",
          "Minimum Window Substring",
          "Longest Repeating Character Replacement",
          "Permutation in String",
        ],
        "medium"
      ),

      createTopic(
        "prefix-sum",
        "Prefix Sum",
        "Optimize cumulative range calculations.",
        [
          "Prefix Sum Fundamentals",
          "Suffix Sum",
          "Range Sum Queries",
          "Subarray Sum Equals K",
          "Difference Arrays",
          "Two Dimensional Prefix Sum",
        ],
        "medium"
      ),

      createTopic(
        "backtracking",
        "Backtracking",
        "Explore possible solutions systematically.",
        [
          "Backtracking Fundamentals",
          "Generate Subsets",
          "Generate Permutations",
          "Combination Sum",
          "Generate Parentheses",
          "N Queens",
          "Sudoku Solver",
          "Word Search",
          "Pruning Techniques",
        ],
        "medium"
      ),

    ],
  },

  // LEVEL 4 — NONLINEAR DATA STRUCTURES

  {
    id: "nonlinear-structures",

    title: "Nonlinear Data Structures",

    description:
      "Learn hierarchical and connected data structures.",

    level: "advanced",

    color: "#f59e0b",

    topics: [

      createTopic(
        "binary-trees",
        "Binary Trees",
        "Understand hierarchical tree structures.",
        [
          "Tree Terminology",
          "Binary Tree Representation",
          "Preorder Traversal",
          "Inorder Traversal",
          "Postorder Traversal",
          "Level Order Traversal",
          "Height and Depth",
          "Diameter of Binary Tree",
          "Balanced Binary Tree",
          "Lowest Common Ancestor",
          "Tree Path Sum",
          "Serialize and Deserialize Tree",
        ],
        "medium"
      ),

      createTopic(
        "bst",
        "Binary Search Trees",
        "Learn ordered tree operations.",
        [
          "BST Fundamentals",
          "Search in BST",
          "Insert in BST",
          "Delete in BST",
          "Validate BST",
          "Kth Smallest Element",
          "Inorder Successor",
          "AVL Tree Introduction",
          "Red Black Tree Introduction",
        ],
        "medium"
      ),

      createTopic(
        "heaps",
        "Heaps",
        "Master priority-based structures.",
        [
          "Heap Fundamentals",
          "Min Heap",
          "Max Heap",
          "Heapify",
          "Priority Queues",
          "Kth Largest Element",
          "Top K Frequent Elements",
          "Merge K Sorted Lists",
          "Median from Data Stream",
        ],
        "medium"
      ),

      createTopic(
        "tries",
        "Tries",
        "Learn prefix-based search structures.",
        [
          "Trie Fundamentals",
          "Insert Word",
          "Search Word",
          "Prefix Search",
          "Delete Word",
          "Autocomplete Concepts",
          "Word Search Using Trie",
          "Bitwise Trie",
        ],
        "medium"
      ),

      createTopic(
        "graphs",
        "Graphs",
        "Represent and traverse networks.",
        [
          "Graph Terminology",
          "Directed and Undirected Graphs",
          "Weighted Graphs",
          "Adjacency Matrix",
          "Adjacency List",
          "Breadth First Search",
          "Depth First Search",
          "Connected Components",
          "Cycle Detection",
          "Bipartite Graphs",
          "Topological Sorting",
          "Kahn's Algorithm",
          "Grid Based Graph Problems",
        ],
        "medium"
      ),

    ],
  },

  // LEVEL 5 — ADVANCED ALGORITHMS

  {
    id: "advanced-algorithms",

    title: "Advanced Algorithms",

    description:
      "Develop advanced problem-solving techniques.",

    level: "professional",

    color: "#ef4444",

    topics: [

      createTopic(
        "greedy",
        "Greedy Algorithms",
        "Make locally optimal algorithmic choices.",
        [
          "Greedy Algorithm Fundamentals",
          "Activity Selection",
          "Fractional Knapsack",
          "Job Sequencing",
          "Jump Game",
          "Interval Scheduling",
          "Merge Intervals",
          "Gas Station Problem",
          "Huffman Coding",
        ],
        "hard"
      ),

      createTopic(
        "dynamic-programming",
        "Dynamic Programming",
        "Optimize overlapping subproblems.",
        [
          "Introduction to Dynamic Programming",
          "Overlapping Subproblems",
          "Optimal Substructure",
          "Memoization",
          "Tabulation",
          "One Dimensional DP",
          "Climbing Stairs",
          "House Robber",
          "Coin Change",
          "Zero One Knapsack",
          "Unbounded Knapsack",
          "Longest Common Subsequence",
          "Longest Increasing Subsequence",
          "Edit Distance",
          "Grid Dynamic Programming",
          "Partition Dynamic Programming",
          "Tree Dynamic Programming",
          "Bitmask Dynamic Programming",
          "Space Optimization",
        ],
        "hard"
      ),

      createTopic(
        "disjoint-set",
        "Disjoint Set Union",
        "Manage connected groups efficiently.",
        [
          "Disjoint Set Fundamentals",
          "Find Operation",
          "Union Operation",
          "Union by Rank",
          "Union by Size",
          "Path Compression",
          "Connected Components Using DSU",
          "Redundant Connection",
        ],
        "hard"
      ),

      createTopic(
        "segment-trees",
        "Segment Trees",
        "Solve efficient range query problems.",
        [
          "Segment Tree Fundamentals",
          "Build Segment Tree",
          "Range Sum Query",
          "Range Minimum Query",
          "Point Updates",
          "Range Updates",
          "Lazy Propagation",
          "Fenwick Tree",
        ],
        "hard"
      ),

      createTopic(
        "advanced-graphs",
        "Advanced Graph Algorithms",
        "Master advanced graph problem solving.",
        [
          "Shortest Path Algorithms",
          "Dijkstra's Algorithm",
          "Bellman Ford Algorithm",
          "Floyd Warshall Algorithm",
          "Minimum Spanning Tree",
          "Prim's Algorithm",
          "Kruskal's Algorithm",
          "Strongly Connected Components",
          "Kosaraju's Algorithm",
          "Tarjan's Algorithm",
          "Bridges and Articulation Points",
          "Network Flow Introduction",
        ],
        "hard"
      ),

    ],
  },

];

// ASSIGN SEQUENTIAL PREREQUISITES

let previousConceptId: string | null = null;

for (const module of modules) {
  for (const topic of module.topics) {
    for (const concept of topic.concepts) {
      concept.prerequisites =
        previousConceptId
          ? [previousConceptId]
          : [];

      previousConceptId = concept.id;
    }
  }
}

export const dsaModules = modules;

// GET ALL DSA TOPICS

export function getDSATopics(): DSATopic[] {
  return dsaModules.flatMap(
    (module) => module.topics
  );
}

// GET ALL INDIVIDUAL CONCEPTS

export function getDSAConcepts(): DSAConcept[] {
  return getDSATopics().flatMap(
    (topic) => topic.concepts
  );
}

// GET A SINGLE TOPIC

export function getDSATopic(
  topicId: string
): DSATopic | undefined {

  return getDSATopics().find(
    (topic) => topic.id === topicId
  );
}

// GET A SINGLE CONCEPT

export function getDSAConcept(
  conceptId: string
): DSAConcept | undefined {

  return getDSAConcepts().find(
    (concept) => concept.id === conceptId
  );
}

// GET LEVEL NAME

export function getDSALevelName(
  level: DSALevel
): string {

  const names: Record<DSALevel, string> = {
    foundation: "Foundation",
    beginner: "Beginner",
    intermediate: "Intermediate",
    advanced: "Advanced",
    professional: "Professional",
  };

  return names[level];
}
