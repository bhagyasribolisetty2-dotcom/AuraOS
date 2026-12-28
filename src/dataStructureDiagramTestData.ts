
import type {
  DataStructureDiagram,
  DataStructureKind,
  DataStructureNode,
  DataStructureEdge,
  DataStructureCell,
} from "./types/academicDiagram";

// ========================================
// REUSABLE TEST HELPERS
// ========================================

function createDiagram(
  kind: DataStructureKind,
  title: string,
  width: number,
  height: number,
  data: Partial<
    Pick<
      DataStructureDiagram,
      | "nodes"
      | "edges"
      | "pointers"
      | "groups"
      | "annotations"
      | "legend"
    >
  >
): DataStructureDiagram {
  return {
    version: 1,
    type: "data-structure",
    kind,
    title,
    width,
    height,
    nodes: [],
    edges: [],
    pointers: [],
    groups: [],
    annotations: [],
    ...data,
  };
}

function valueNode(
  id: string,
  value: string,
  x: number,
  y: number,
  width = 70,
  height = 50,
  shape: DataStructureNode["shape"] = "rectangle"
): DataStructureNode {
  return {
    id,
    x,
    y,
    width,
    height,
    shape,
    cells: [
      {
        id: "value",
        value,
        role: "value",
      },
    ],
  };
}

function treeEdge(
  id: string,
  parent: string,
  child: string
): DataStructureEdge {
  return {
    id,
    from: {
      nodeId: parent,
      side: "bottom",
    },
    to: {
      nodeId: child,
      side: "top",
    },
    direction: "none",
  };
}

// ========================================
// TEST 13 - ARRAY
// ========================================

export const arrayDiagram = createDiagram(
  "array",
  "One-Dimensional Array and Memory Addresses",
  700,
  250,
  {
    nodes: [
      {
        id: "array",
        x: 100,
        y: 80,
        width: 500,
        height: 65,
        shape: "rectangle",

        cells: [10, 20, 30, 40, 50].map(
          (value, index) => ({
            id: `cell-${index}`,
            value: String(value),
            index: String(index),
            address: String(1000 + index * 4),
            color: index === 2 ? "yellow" : "blue",
          })
        ),
      },
    ],

    annotations: [
      {
        id: "a1",
        text: "Each integer occupies 4 bytes",
        x: 350,
        y: 200,
      },
      {
        id: "a2",
        text: "Address of A[i] = 1000 + i × 4",
        x: 350,
        y: 225,
      },
    ],

    legend: [
      {
        label: "Array element",
        color: "blue",
      },
      {
        label: "Selected element",
        color: "yellow",
      },
    ],
  }
);

// ========================================
// TEST 14 - MATRIX
// ========================================

export const matrixDiagram = createDiagram(
  "matrix",
  "Two-Dimensional Array (3 × 4)",
  700,
  340,
  {
    nodes: Array.from(
      { length: 3 },
      (_, row) => ({
        id: `row-${row}`,
        x: 180,
        y: 80 + row * 60,
        width: 400,
        height: 60,
        shape: "rectangle" as const,

        cells: Array.from(
          { length: 4 },
          (_, column) => ({
            id: `cell-${column}`,
            value: String(row * 4 + column + 1),
            color:
              row === 1 && column === 2
                ? "yellow" as const
                : "blue" as const,
          })
        ),
      })
    ),

    annotations: [
      ...Array.from(
        { length: 4 },
        (_, column) => ({
          id: `column-${column}`,
          text: String(column),
          x: 230 + column * 100,
          y: 60,
        })
      ),

      ...Array.from(
        { length: 3 },
        (_, row) => ({
          id: `row-label-${row}`,
          text: String(row),
          x: 150,
          y: 115 + row * 60,
        })
      ),

      {
        id: "selected",
        text: "A[1][2] = 7",
        x: 380,
        y: 300,
      },
    ],
  }
);

// ========================================
// LINKED LIST HELPERS
// ========================================

function listNode(
  id: string,
  value: string,
  x: number,
  y: number,
  last = false
): DataStructureNode {
  return {
    id,
    x,
    y,
    width: 120,
    height: 60,
    shape: "record",

    cells: [
      {
        id: "data",
        value,
        label: "Data",
      },
      {
        id: "next",
        value: "",
        label: "Next",
        role: last ? "null" : "pointer",
      },
    ],
  };
}

function nextEdge(
  id: string,
  from: string,
  to: string
): DataStructureEdge {
  return {
    id,
    from: {
      nodeId: from,
      cellId: "next",
      side: "center",
    },
    to: {
      nodeId: to,
      side: "left",
    },
    direction: "forward",
  };
}

// ========================================
// TEST 15 - SINGLY LINKED LIST
// ========================================

export const singlyLinkedListDiagram =
  createDiagram(
    "singly-linked-list",
    "Singly Linked List",
    760,
    280,
    {
      nodes: [
        listNode("n1", "10", 80, 120),
        listNode("n2", "20", 320, 120),
        listNode("n3", "30", 560, 120, true),
      ],

      edges: [
        nextEdge("e1", "n1", "n2"),
        nextEdge("e2", "n2", "n3"),
      ],

      pointers: [
        {
          id: "head",
          label: "HEAD",
          x: 110,
          y: 45,
          target: {
            nodeId: "n1",
            cellId: "data",
            side: "top",
          },
        },
      ],

      annotations: [
        {
          id: "a1",
          text: "NULL",
          x: 650,
          y: 200,
        },
        {
          id: "a2",
          text: "Each node stores data and a reference to the next node.",
          x: 380,
          y: 250,
        },
      ],
    }
  );

// ========================================
// TEST 16 - DOUBLY LINKED LIST
// ========================================

const doublyNodes: DataStructureNode[] =
  [10, 20, 30].map((value, index) => ({
    id: `n${index + 1}`,
    x: 100 + index * 300,
    y: 150,
    width: 180,
    height: 60,
    shape: "record",

    cells: [
      {
        id: "prev",
        value: "",
        label: "Prev",
        role: index === 0 ? "null" : "pointer",
      },
      {
        id: "data",
        value: String(value),
        label: "Data",
      },
      {
        id: "next",
        value: "",
        label: "Next",
        role: index === 2 ? "null" : "pointer",
      },
    ],
  }));

const doublyEdges: DataStructureEdge[] = [
  nextEdge("next-1", "n1", "n2"),
  nextEdge("next-2", "n2", "n3"),

  {
    id: "prev-1",
    from: {
      nodeId: "n2",
      cellId: "prev",
      side: "center",
    },
    to: {
      nodeId: "n1",
      side: "bottom",
    },
    points: [
      { x: 430, y: 260 },
      { x: 190, y: 260 },
    ],
    direction: "forward",
    color: "purple",
  },

  {
    id: "prev-2",
    from: {
      nodeId: "n3",
      cellId: "prev",
      side: "center",
    },
    to: {
      nodeId: "n2",
      side: "bottom",
    },
    points: [
      { x: 730, y: 260 },
      { x: 490, y: 260 },
    ],
    direction: "forward",
    color: "purple",
  },
];

export const doublyLinkedListDiagram =
  createDiagram(
    "doubly-linked-list",
    "Doubly Linked List",
    980,
    350,
    {
      nodes: doublyNodes,
      edges: doublyEdges,

      pointers: [
        {
          id: "head",
          label: "HEAD",
          x: 190,
          y: 65,
          target: {
            nodeId: "n1",
            side: "top",
          },
        },
        {
          id: "tail",
          label: "TAIL",
          x: 790,
          y: 65,
          target: {
            nodeId: "n3",
            side: "top",
          },
        },
      ],

      legend: [
        {
          label: "Next connections",
          color: "neutral",
        },
        {
          label: "Previous connections",
          color: "purple",
        },
      ],
    }
  );

// ========================================
// TEST 17 - CIRCULAR LINKED LIST
// ========================================

export const circularLinkedListDiagram =
  createDiagram(
    "circular-linked-list",
    "Circular Singly Linked List",
    800,
    350,
    {
      nodes: [
        listNode("n1", "10", 80, 120),
        listNode("n2", "20", 320, 120),
        listNode("n3", "30", 560, 120),
      ],

      edges: [
        nextEdge("e1", "n1", "n2"),
        nextEdge("e2", "n2", "n3"),

        {
          id: "return",
          from: {
            nodeId: "n3",
            cellId: "next",
            side: "center",
          },
          to: {
            nodeId: "n1",
            side: "left",
          },

          points: [
            { x: 740, y: 150 },
            { x: 740, y: 260 },
            { x: 35, y: 260 },
            { x: 35, y: 150 },
          ],

          direction: "forward",
          style: "curved",
          color: "blue",
        },
      ],

      pointers: [
        {
          id: "head",
          label: "HEAD",
          x: 110,
          y: 45,
          target: {
            nodeId: "n1",
            cellId: "data",
            side: "top",
          },
        },
      ],

      annotations: [
        {
          id: "a1",
          text: "The last node links back to the first node.",
          x: 400,
          y: 315,
        },
      ],
    }
  );

// ========================================
// TEST 18 - STACK
// ========================================

export const stackDiagram = createDiagram(
  "stack",
  "Stack - Last In, First Out (LIFO)",
  600,
  400,
  {
    nodes: [40, 30, 20, 10].map(
      (value, index) => ({
        ...valueNode(
          `s${index}`,
          String(value),
          220,
          70 + index * 60,
          130,
          60
        ),
        highlighted: index === 0,
      })
    ),

    pointers: [
      {
        id: "top",
        label: "TOP",
        x: 450,
        y: 100,
        target: {
          nodeId: "s0",
          side: "right",
        },
      },
    ],

    annotations: [
      {
        id: "a1",
        text: "Push and pop occur at the top.",
        x: 285,
        y: 350,
      },
      {
        id: "a2",
        text: "BOTTOM",
        x: 285,
        y: 330,
      },
    ],
  }
);

// ========================================
// TEST 19 - QUEUE
// ========================================

export const queueDiagram = createDiagram(
  "queue",
  "Linear Queue - First In, First Out (FIFO)",
  760,
  280,
  {
    nodes: [
      {
        id: "queue",
        x: 100,
        y: 120,
        width: 500,
        height: 65,
        shape: "rectangle",

        cells: ["10", "20", "30", "40", ""].map(
          (value, index): DataStructureCell => ({
            id: `q${index}`,
            value,
            address: String(index),
            role: value ? "value" : "empty",
          })
        ),
      },
    ],

    pointers: [
      {
        id: "front",
        label: "FRONT",
        x: 150,
        y: 55,
        target: {
          nodeId: "queue",
          cellId: "q0",
          side: "top",
        },
      },
      {
        id: "rear",
        label: "REAR",
        x: 450,
        y: 55,
        target: {
          nodeId: "queue",
          cellId: "q3",
          side: "top",
        },
      },
    ],

    annotations: [
      {
        id: "a1",
        text: "Deletion at FRONT",
        x: 150,
        y: 245,
      },
      {
        id: "a2",
        text: "Insertion after REAR",
        x: 500,
        y: 245,
      },
    ],
  }
);

// ========================================
// TREE AND HEAP HELPERS
// ========================================

function createTreeNodes(
  values: number[]
): DataStructureNode[] {
  const positions = [
    { x: 370, y: 45 },
    { x: 190, y: 165 },
    { x: 550, y: 165 },
    { x: 100, y: 285 },
    { x: 280, y: 285 },
    { x: 460, y: 285 },
    { x: 640, y: 285 },
  ];

  return values.map((value, index) => ({
    ...valueNode(
      `n${index}`,
      String(value),
      positions[index].x,
      positions[index].y,
      60,
      60,
      "circle"
    ),
    highlighted: index === 0,
  }));
}

const binaryTreeEdges = Array.from(
  { length: 6 },
  (_, index) => {
    const child = index + 1;
    const parent = Math.floor((child - 1) / 2);

    return treeEdge(
      `e${child}`,
      `n${parent}`,
      `n${child}`
    );
  }
);

// ========================================
// TEST 20 - BINARY SEARCH TREE
// ========================================

export const binarySearchTreeDiagram =
  createDiagram(
    "binary-search-tree",
    "Binary Search Tree",
    800,
    440,
    {
      nodes: createTreeNodes([
        50, 30, 70, 20, 40, 60, 80,
      ]),

      edges: binaryTreeEdges,

      annotations: [
        {
          id: "a1",
          text: "Left subtree < Root < Right subtree",
          x: 400,
          y: 395,
        },
        {
          id: "a2",
          text: "Inorder: 20, 30, 40, 50, 60, 70, 80",
          x: 400,
          y: 420,
        },
      ],
    }
  );

// ========================================
// TEST 21 - MIN HEAP
// ========================================

export const minHeapDiagram = createDiagram(
  "min-heap",
  "Min Heap with Array Representation",
  800,
  550,
  {
    nodes: [
      ...createTreeNodes([
        5, 10, 15, 20, 30, 25, 40,
      ]),

      {
        id: "heap-array",
        x: 120,
        y: 435,
        width: 560,
        height: 50,
        shape: "rectangle",

        cells: [5, 10, 15, 20, 30, 25, 40].map(
          (value, index) => ({
            id: `h${index}`,
            value: String(value),
            index: String(index),
          })
        ),
      },
    ],

    edges: binaryTreeEdges,

    annotations: [
      {
        id: "a1",
        text: "Every parent is less than or equal to its children.",
        x: 400,
        y: 380,
      },
      {
        id: "a2",
        text: "Level-order array representation",
        x: 400,
        y: 520,
      },
    ],
  }
);

// ========================================
// TEST 22 - WEIGHTED GRAPH
// ========================================

export const weightedGraphDiagram =
  createDiagram(
    "graph",
    "Undirected Weighted Graph",
    700,
    400,
    {
      nodes: [
        valueNode("A", "A", 100, 70, 60, 60, "circle"),
        valueNode("B", "B", 520, 70, 60, 60, "circle"),
        valueNode("C", "C", 100, 280, 60, 60, "circle"),
        valueNode("D", "D", 520, 280, 60, 60, "circle"),
      ],

      edges: [
        {
          id: "AB",
          from: { nodeId: "A", side: "right" },
          to: { nodeId: "B", side: "left" },
          direction: "none",
          weight: "4",
        },
        {
          id: "AC",
          from: { nodeId: "A", side: "bottom" },
          to: { nodeId: "C", side: "top" },
          direction: "none",
          weight: "2",
        },
        {
          id: "BD",
          from: { nodeId: "B", side: "bottom" },
          to: { nodeId: "D", side: "top" },
          direction: "none",
          weight: "3",
        },
        {
          id: "CD",
          from: { nodeId: "C", side: "right" },
          to: { nodeId: "D", side: "left" },
          direction: "none",
          weight: "5",
        },
        {
          id: "CB",
          from: { nodeId: "C", side: "center" },
          to: { nodeId: "B", side: "center" },
          direction: "none",
          weight: "1",
        },
      ],
    }
  );

// ========================================
// TEST 23 - HASH TABLE
// ========================================

export const hashTableDiagram = createDiagram(
  "hash-table",
  "Hash Table with Separate Chaining",
  800,
  500,
  {
    nodes: [
      ...Array.from(
        { length: 5 },
        (_, index): DataStructureNode => ({
          id: `bucket-${index}`,
          x: 100,
          y: 70 + index * 70,
          width: 90,
          height: 50,
          shape: "rectangle",

          cells: [
            {
              id: "pointer",
              value: "",
              role:
                index === 1 || index === 3
                  ? "pointer"
                  : "null",
            },
          ],
        })
      ),

      listNode("key11", "11", 300, 140),
      listNode("key21", "21", 540, 140, true),
      listNode("key13", "13", 300, 280, true),
    ],

    edges: [
      {
        id: "bucket1-link",
        from: {
          nodeId: "bucket-1",
          cellId: "pointer",
          side: "center",
        },
        to: {
          nodeId: "key11",
          side: "left",
        },
        points: [
          { x: 240, y: 165 },
          { x: 240, y: 170 },
        ],
        direction: "forward",
      },

      nextEdge("collision", "key11", "key21"),

      {
        id: "bucket3-link",
        from: {
          nodeId: "bucket-3",
          cellId: "pointer",
          side: "center",
        },
        to: {
          nodeId: "key13",
          side: "left",
        },
        points: [
          { x: 240, y: 305 },
          { x: 240, y: 310 },
        ],
        direction: "forward",
      },
    ],

    groups: [
      {
        id: "bucket-group",
        label: "Buckets",
        x: 45,
        y: 30,
        width: 180,
        height: 390,
        color: "neutral",
      },
    ],

    annotations: [
      ...Array.from(
        { length: 5 },
        (_, index) => ({
          id: `index-${index}`,
          text: String(index),
          x: 75,
          y: 100 + index * 70,
        })
      ),

      {
        id: "a1",
        text: "h(k) = k mod 5",
        x: 400,
        y: 450,
      },
      {
        id: "a2",
        text: "11 and 21 collide at bucket 1.",
        x: 400,
        y: 475,
      },
    ],
  }
);

// ========================================
// EXPORT ALL PREVIEW TESTS
// ========================================

export const dataStructureTestDiagrams: DataStructureDiagram[] = [
  arrayDiagram,
  matrixDiagram,
  singlyLinkedListDiagram,
  doublyLinkedListDiagram,
  circularLinkedListDiagram,
  stackDiagram,
  queueDiagram,
  binarySearchTreeDiagram,
  minHeapDiagram,
  weightedGraphDiagram,
  hashTableDiagram,
];
