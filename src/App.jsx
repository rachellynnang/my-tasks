import { useState, useEffect } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  X,
  Trash2,
  GripVertical,
} from 'lucide-react'

const STORAGE_KEY = 'tiimo-tasks'
const GROUPS_KEY = 'tiimo-groups'

// Shared style for all lucide icons: black outline strokes only
const ICON_PROPS = { strokeWidth: 1.5, color: '#1a1a1a' }

// Categories available when adding a task
const CATEGORIES = [
  { id: 'work', label: 'Work', emoji: '💼' },
  { id: 'personal', label: 'Personal', emoji: '🌸' },
  { id: 'errands', label: 'Errands', emoji: '🛒' },
  { id: 'urgent', label: 'Urgent', emoji: '⚡' },
]

// ----- Date helpers (all dates are normalized to local midnight) -----
const startOfDay = (d) => {
  const copy = new Date(d)
  copy.setHours(0, 0, 0, 0)
  return copy
}

const addDays = (d, n) => {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + n)
  return copy
}

const dateKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`

const formatHeader = (d) =>
  `${d.toLocaleDateString('en-US', { weekday: 'long' })} ${d.getDate()}`

const formatChip = (d) =>
  `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.getDate()}`

const formatFullDate = (d) =>
  d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

const TODAY = startOfDay(new Date())

// Default groups for any day that hasn't been customized
const defaultGroupsFor = (dateKeyStr) => [
  { id: `${dateKeyStr}-personal`, name: 'Personal' },
  { id: `${dateKeyStr}-work`, name: 'Work' },
]

// Migrate a task saved under the old Morning/Afternoon/Evening model
const migrateTask = (task) => {
  if (!task.section) return task
  const { section, emoji, timeStart, timeEnd, ...rest } = task
  const groupId =
    section === 'evening' ? `${task.date}-work` : `${task.date}-personal`
  return { ...rest, groupId }
}

function App() {
  // Tasks persisted in localStorage, grouped by date + groupId
  const [tasks, setTasks] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return []
    return JSON.parse(saved).map(migrateTask)
  })

  // Groups (id + name) per day, keyed by dateKey. Days not present here use defaultGroupsFor.
  const [groups, setGroups] = useState(() => {
    const saved = localStorage.getItem(GROUPS_KEY)
    return saved ? JSON.parse(saved) : {}
  })

  // The first day shown in the main panel (desktop shows this + next 3 days)
  const [selectedDate, setSelectedDate] = useState(TODAY)

  // Month currently displayed in the mini calendar and month view
  const [calendarMonth, setCalendarMonth] = useState(
    new Date(TODAY.getFullYear(), TODAY.getMonth(), 1),
  )

  // Groups collapsed by the user, keyed by group id
  const [collapsed, setCollapsed] = useState({})

  // Inline "add task" form target, e.g. { date: '2026-06-14', groupId: '...' }
  const [addingTask, setAddingTask] = useState(null)

  // Main panel view: 'week' (4-day columns) or 'month' (calendar grid)
  const [viewMode, setViewMode] = useState('week')

  // Newly created group that should immediately enter edit mode
  const [newGroupId, setNewGroupId] = useState(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
  }, [tasks])

  useEffect(() => {
    localStorage.setItem(GROUPS_KEY, JSON.stringify(groups))
  }, [groups])

  const getDayGroups = (dateKeyStr) => groups[dateKeyStr] || defaultGroupsFor(dateKeyStr)

  const toggleSection = (key) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const toggleTask = (id) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    )
  }

  const deleteTask = (id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id))
  }

  const addTask = (date, groupId, task) => {
    setTasks((prev) => [
      ...prev,
      { id: Date.now(), date, groupId, done: false, ...task },
    ])
    setAddingTask(null)
  }

  const updateTask = (id, updates) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    )
  }

  // Move a task to a different day + group (drag and drop)
  const moveTask = (id, date, groupId) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, date, groupId } : t)),
    )
  }

  // Add a new "New Group" to a day, and flag it to auto-enter edit mode
  const addGroup = (dateKeyStr) => {
    const newId = `${dateKeyStr}-group-${Date.now()}`
    setGroups((prev) => ({
      ...prev,
      [dateKeyStr]: [...getDayGroups(dateKeyStr), { id: newId, name: 'New Group' }],
    }))
    setNewGroupId(newId)
  }

  // Remove a group and all of its tasks for that day
  const deleteGroup = (dateKeyStr, groupId) => {
    setGroups((prev) => ({
      ...prev,
      [dateKeyStr]: getDayGroups(dateKeyStr).filter((g) => g.id !== groupId),
    }))
    setTasks((prev) =>
      prev.filter((t) => !(t.date === dateKeyStr && t.groupId === groupId)),
    )
  }

  const renameGroup = (dateKeyStr, groupId, name) => {
    setGroups((prev) => ({
      ...prev,
      [dateKeyStr]: getDayGroups(dateKeyStr).map((g) =>
        g.id === groupId ? { ...g, name } : g,
      ),
    }))
  }

  // Move an entire group (and its tasks) from one day to another
  const moveGroup = (fromDateKey, groupId, toDateKey) => {
    const fromGroups = getDayGroups(fromDateKey)
    const moving = fromGroups.find((g) => g.id === groupId)
    if (!moving) return
    const newFrom = fromGroups.filter((g) => g.id !== groupId)
    const newTo = [...getDayGroups(toDateKey), moving]
    setGroups((prev) => ({ ...prev, [fromDateKey]: newFrom, [toDateKey]: newTo }))
    setTasks((prev) =>
      prev.map((t) =>
        t.date === fromDateKey && t.groupId === groupId
          ? { ...t, date: toDateKey }
          : t,
      ),
    )
  }

  // Jump to a date selected from the month view and switch to week view
  const selectFromMonth = (date) => {
    setSelectedDate(startOfDay(date))
    setViewMode('week')
  }

  // Days shown in the desktop main panel: selectedDate + next 3 days
  const visibleDates = Array.from({ length: 4 }, (_, i) =>
    addDays(selectedDate, i),
  )

  // Next 14 days for the mobile date strip
  const next14Days = Array.from({ length: 14 }, (_, i) => addDays(TODAY, i))

  return (
    <div className="flex h-screen overflow-hidden bg-bg text-gray-800">
      {/* ---------- Desktop sidebar ---------- */}
      <aside className="hidden md:flex md:flex-col w-[240px] flex-shrink-0 bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] p-4 overflow-y-auto">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <h1 className="font-bold text-xl" style={{ fontFamily: "'Recoleta', serif" }}>
            {formatFullDate(TODAY)}
          </h1>
          <span className="bg-accent text-white text-xs font-bold px-2 py-1 rounded-full">
            Today
          </span>
        </div>

        <MiniCalendar
          calendarMonth={calendarMonth}
          setCalendarMonth={setCalendarMonth}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
        />

        <div className="flex-1" />

        <button
          onClick={() => {
            const key = dateKey(selectedDate)
            const target = getDayGroups(key)[0]
            setCollapsed((prev) => ({ ...prev, [target.id]: false }))
            setAddingTask({ date: key, groupId: target.id })
            setViewMode('week')
          }}
          className="mt-4 flex items-center justify-center gap-2 bg-accent text-white text-sm font-bold rounded-card py-3 shadow-[0_2px_8px_rgba(0,0,0,0.06)] hover:opacity-90 transition-opacity"
        >
          <Plus size={16} {...ICON_PROPS} color="#ffffff" />
          Add Task
        </button>
      </aside>

      {/* ---------- Mobile top date strip ---------- */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-10 bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] px-3 py-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {next14Days.map((d) => {
            const isSelected = dateKey(d) === dateKey(selectedDate)
            return (
              <button
                key={dateKey(d)}
                onClick={() => setSelectedDate(startOfDay(d))}
                className={`flex-shrink-0 text-xs font-medium px-3 py-2 rounded-card transition-colors ${
                  isSelected
                    ? 'bg-accent text-white'
                    : 'bg-bg text-gray-600'
                }`}
              >
                {formatChip(d)}
              </button>
            )
          })}
        </div>
      </div>

      {/* ---------- Main panel ---------- */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6 pt-20 md:pt-6">
        {/* View toggle */}
        <div className="flex items-center gap-2 mb-4">
          <button
            onClick={() => setViewMode('week')}
            className={`text-sm font-bold px-4 py-2 rounded-card transition-colors ${
              viewMode === 'week'
                ? 'bg-accent text-white'
                : 'bg-white text-gray-600'
            }`}
          >
            Week
          </button>
          <button
            onClick={() => setViewMode('month')}
            className={`text-sm font-bold px-4 py-2 rounded-card transition-colors ${
              viewMode === 'month'
                ? 'bg-accent text-white'
                : 'bg-white text-gray-600'
            }`}
          >
            Month
          </button>
        </div>

        {viewMode === 'month' ? (
          <MonthView
            calendarMonth={calendarMonth}
            tasks={tasks}
            onSelectDate={selectFromMonth}
          />
        ) : (
          <>
            {/* Desktop: exactly 4 day columns side by side */}
            <div className="hidden md:flex gap-4 h-full">
              {visibleDates.map((date) => (
                <DayColumn
                  key={dateKey(date)}
                  date={date}
                  tasks={tasks}
                  groups={groups}
                  collapsed={collapsed}
                  toggleSection={toggleSection}
                  toggleTask={toggleTask}
                  deleteTask={deleteTask}
                  updateTask={updateTask}
                  addTask={addTask}
                  addingTask={addingTask}
                  setAddingTask={setAddingTask}
                  moveTask={moveTask}
                  addGroup={addGroup}
                  deleteGroup={deleteGroup}
                  renameGroup={renameGroup}
                  moveGroup={moveGroup}
                  newGroupId={newGroupId}
                  clearNewGroupId={() => setNewGroupId(null)}
                />
              ))}
            </div>

            {/* Mobile: 1 day at a time with swipe arrows */}
            <div className="md:hidden">
              <div className="flex items-center justify-between mb-3">
                <button
                  onClick={() => setSelectedDate((d) => addDays(d, -1))}
                  className="p-2 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)]"
                  aria-label="Previous day"
                >
                  <ChevronLeft size={18} {...ICON_PROPS} />
                </button>
                <h2 className="font-bold text-base">{formatHeader(selectedDate)}</h2>
                <button
                  onClick={() => setSelectedDate((d) => addDays(d, 1))}
                  className="p-2 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)]"
                  aria-label="Next day"
                >
                  <ChevronRight size={18} {...ICON_PROPS} />
                </button>
              </div>
              <DayColumn
                date={selectedDate}
                tasks={tasks}
                groups={groups}
                collapsed={collapsed}
                toggleSection={toggleSection}
                toggleTask={toggleTask}
                deleteTask={deleteTask}
                updateTask={updateTask}
                addTask={addTask}
                addingTask={addingTask}
                setAddingTask={setAddingTask}
                moveTask={moveTask}
                addGroup={addGroup}
                deleteGroup={deleteGroup}
                renameGroup={renameGroup}
                moveGroup={moveGroup}
                newGroupId={newGroupId}
                clearNewGroupId={() => setNewGroupId(null)}
                hideHeader
                fullWidth
              />
            </div>
          </>
        )}
      </main>
    </div>
  )
}

// ----- Mini monthly calendar (sidebar) -----
function MiniCalendar({ calendarMonth, setCalendarMonth, selectedDate, onSelectDate }) {
  const year = calendarMonth.getFullYear()
  const month = calendarMonth.getMonth()
  const firstDayOffset = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  const monthLabel = calendarMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="font-bold text-sm">{monthLabel}</span>
        <div className="flex gap-1">
          <button
            onClick={() =>
              setCalendarMonth(new Date(year, month - 1, 1))
            }
            className="p-1 rounded-full hover:bg-bg"
            aria-label="Previous month"
          >
            <ChevronLeft size={14} {...ICON_PROPS} />
          </button>
          <button
            onClick={() =>
              setCalendarMonth(new Date(year, month + 1, 1))
            }
            className="p-1 rounded-full hover:bg-bg"
            aria-label="Next month"
          >
            <ChevronRight size={14} {...ICON_PROPS} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <span key={i} className="text-[10px] font-bold text-gray-400">
            {d}
          </span>
        ))}
        {cells.map((day, i) => {
          if (!day) return <span key={i} />
          const cellDate = startOfDay(new Date(year, month, day))
          const isSelected = dateKey(cellDate) === dateKey(selectedDate)
          const isToday = dateKey(cellDate) === dateKey(TODAY)
          return (
            <button
              key={i}
              onClick={() => onSelectDate(cellDate)}
              className={`w-7 h-7 mx-auto flex items-center justify-center text-xs rounded-full transition-colors ${
                isSelected || isToday
                  ? 'bg-accent text-white font-bold'
                  : 'text-gray-600 hover:bg-bg'
              }`}
            >
              {day}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ----- Full month calendar grid (main panel) -----
function MonthView({ calendarMonth, tasks, onSelectDate }) {
  const year = calendarMonth.getFullYear()
  const month = calendarMonth.getMonth()
  const firstDayOffset = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  const monthLabel = calendarMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="bg-white rounded-card shadow-[0_2px_8px_rgba(0,0,0,0.06)] p-4">
      <h2 className="font-bold text-base mb-3">{monthLabel}</h2>
      <div className="grid grid-cols-7 gap-2 mb-2 text-center">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <span key={d} className="text-xs font-bold text-gray-400">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-2">
        {cells.map((day, i) => {
          if (!day) return <div key={i} />
          const cellDate = startOfDay(new Date(year, month, day))
          const cellKey = dateKey(cellDate)
          const dayTasks = tasks.filter((t) => t.date === cellKey)
          const isToday = cellKey === dateKey(TODAY)
          return (
            <button
              key={i}
              onClick={() => onSelectDate(cellDate)}
              className={`flex flex-col items-start gap-1 rounded-card p-1.5 min-h-[80px] text-left hover:bg-bg transition-colors ${
                isToday ? 'ring-2 ring-accent' : ''
              }`}
            >
              <span className="text-xs font-bold">{day}</span>
              {dayTasks.slice(0, 3).map((t) => (
                <span
                  key={t.id}
                  className="w-full text-[10px] truncate bg-accent text-white rounded px-1 py-0.5"
                >
                  {t.text}
                </span>
              ))}
              {dayTasks.length > 3 && (
                <span className="text-[10px] text-gray-400">
                  +{dayTasks.length - 3} more
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ----- A single day column with its groups -----
function DayColumn({
  date,
  tasks,
  groups,
  collapsed,
  toggleSection,
  toggleTask,
  deleteTask,
  updateTask,
  addTask,
  addingTask,
  setAddingTask,
  moveTask,
  addGroup,
  deleteGroup,
  renameGroup,
  moveGroup,
  newGroupId,
  clearNewGroupId,
  hideHeader,
  fullWidth,
}) {
  const key = dateKey(date)
  const dayTasks = tasks.filter((t) => t.date === key)
  const dayGroups = groups[key] || defaultGroupsFor(key)
  const [groupDragOver, setGroupDragOver] = useState(false)

  const handleGroupDragOver = (e) => {
    if (e.dataTransfer.types.includes('application/x-tiimo-group')) {
      e.preventDefault()
      setGroupDragOver(true)
    }
  }

  const handleGroupDrop = (e) => {
    if (e.dataTransfer.types.includes('application/x-tiimo-group')) {
      e.preventDefault()
      setGroupDragOver(false)
      const data = JSON.parse(e.dataTransfer.getData('application/x-tiimo-group'))
      if (data.fromDate !== key) moveGroup(data.fromDate, data.groupId, key)
    }
  }

  return (
    <div
      onDragOver={handleGroupDragOver}
      onDragLeave={() => setGroupDragOver(false)}
      onDrop={handleGroupDrop}
      className={`flex flex-col gap-3 min-w-0 rounded-card border-2 transition-colors ${
        fullWidth ? 'w-full' : 'flex-1'
      } ${groupDragOver ? 'border-dashed border-accent' : 'border-transparent'}`}
    >
      {!hideHeader && (
        <h2 className="font-bold text-base px-1">{formatHeader(date)}</h2>
      )}

      <ProgressBar tasks={dayTasks} />

      {dayGroups.map((group) => (
        <GroupBlock
          key={group.id}
          dateKeyStr={key}
          group={group}
          tasks={dayTasks.filter((t) => t.groupId === group.id)}
          isCollapsed={collapsed[group.id]}
          onToggleCollapse={() => toggleSection(group.id)}
          toggleTask={toggleTask}
          deleteTask={deleteTask}
          updateTask={updateTask}
          moveTask={moveTask}
          isAdding={
            addingTask &&
            addingTask.date === key &&
            addingTask.groupId === group.id
          }
          onStartAdd={() => setAddingTask({ date: key, groupId: group.id })}
          onAdd={(values) => addTask(key, group.id, values)}
          onCancelAdd={() => setAddingTask(null)}
          onRename={(name) => renameGroup(key, group.id, name)}
          onDelete={() => deleteGroup(key, group.id)}
          autoEdit={newGroupId === group.id}
          onAutoEditHandled={clearNewGroupId}
        />
      ))}

      <button
        onClick={() => addGroup(key)}
        className="flex items-center gap-1 text-sm font-medium text-accent self-start px-1"
      >
        <Plus size={14} strokeWidth={1.5} color="#7C5CBF" />
        Add group
      </button>
    </div>
  )
}

// ----- Daily progress bar showing completed vs total tasks -----
function ProgressBar({ tasks }) {
  const total = tasks.length
  const done = tasks.filter((t) => t.done).length
  const percent = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <div className="px-1">
      <div className="w-full h-2 bg-[#E5E7EB] rounded-full overflow-hidden">
        <div
          className="h-full bg-accent rounded-full transition-all duration-[400ms] ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-xs text-gray-400 mt-1">
        {total > 0 ? `${done} / ${total} tasks · ${percent}%` : 'No tasks yet'}
      </p>
    </div>
  )
}

// ----- One group block: header (drag handle, name, edit/delete) + its tasks -----
function GroupBlock({
  dateKeyStr,
  group,
  tasks,
  isCollapsed,
  onToggleCollapse,
  toggleTask,
  deleteTask,
  updateTask,
  moveTask,
  isAdding,
  onStartAdd,
  onAdd,
  onCancelAdd,
  onRename,
  onDelete,
  autoEdit,
  onAutoEditHandled,
}) {
  const [taskDragOver, setTaskDragOver] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [draftName, setDraftName] = useState(group.name)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (autoEdit) {
      setDraftName(group.name)
      setEditingName(true)
      onAutoEditHandled()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoEdit])

  const saveName = () => {
    onRename(draftName.trim() || group.name)
    setEditingName(false)
  }

  const handleTaskDragOver = (e) => {
    if (e.dataTransfer.types.includes('application/x-tiimo-task')) {
      e.preventDefault()
      setTaskDragOver(true)
    }
  }

  const handleTaskDrop = (e) => {
    if (e.dataTransfer.types.includes('application/x-tiimo-task')) {
      e.preventDefault()
      setTaskDragOver(false)
      const taskId = Number(e.dataTransfer.getData('application/x-tiimo-task'))
      if (taskId) moveTask(taskId, dateKeyStr, group.id)
    }
  }

  const handleGroupDragStart = (e) => {
    e.dataTransfer.setData(
      'application/x-tiimo-group',
      JSON.stringify({ groupId: group.id, fromDate: dateKeyStr }),
    )
  }

  return (
    <div
      onDragOver={handleTaskDragOver}
      onDragLeave={() => setTaskDragOver(false)}
      onDrop={handleTaskDrop}
      className={`bg-white rounded-card shadow-[0_2px_8px_rgba(0,0,0,0.06)] p-3 border-2 transition-colors ${
        taskDragOver ? 'border-accent' : 'border-transparent'
      }`}
    >
      {/* Group header */}
      <div
        draggable={!editingName}
        onDragStart={handleGroupDragStart}
        className="w-full flex items-center justify-between mb-1 gap-2 cursor-grab"
      >
        <span className="flex items-center gap-2 text-xs font-bold text-gray-400 tracking-wide min-w-0">
          <GripVertical size={14} strokeWidth={1.5} color="#9CA3AF" />
          {editingName ? (
            <input
              type="text"
              autoFocus
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveName()}
              onBlur={saveName}
              className="text-xs font-bold text-gray-400 tracking-wide bg-transparent outline-none border-b border-transparent focus:border-accent w-24"
            />
          ) : (
            <span
              onClick={() => {
                setDraftName(group.name)
                setEditingName(true)
              }}
              className="truncate cursor-pointer"
            >
              {group.name}
            </span>
          )}
          <span className="text-gray-300 flex-shrink-0">({tasks.length})</span>
          {!editingName && !confirmDelete && (
            <button
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete group"
              className="flex-shrink-0"
            >
              <Trash2 size={12} {...ICON_PROPS} />
            </button>
          )}
        </span>
        <button onClick={onToggleCollapse} aria-label="Toggle group" className="flex-shrink-0">
          {isCollapsed ? (
            <ChevronDown size={14} {...ICON_PROPS} />
          ) : (
            <ChevronUp size={14} {...ICON_PROPS} />
          )}
        </button>
      </div>

      {/* Inline delete confirmation */}
      {confirmDelete && (
        <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
          <span>Delete group and its tasks?</span>
          <button onClick={onDelete} className="font-bold text-accent">
            Yes
          </button>
          <button onClick={() => setConfirmDelete(false)} className="font-bold text-gray-400">
            No
          </button>
        </div>
      )}

      {!isCollapsed && (
        <div className="flex flex-col gap-2 mt-2">
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onToggle={() => toggleTask(task.id)}
              onDelete={() => deleteTask(task.id)}
              onUpdate={(updates) => updateTask(task.id, updates)}
            />
          ))}

          {isAdding ? (
            <AddTaskForm onAdd={onAdd} onCancel={onCancelAdd} />
          ) : (
            <button
              onClick={onStartAdd}
              className="text-left text-sm text-gray-300 hover:text-accent transition-colors py-1.5 px-1"
            >
              + Add task
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ----- A single task card -----
function TaskCard({ task, onToggle, onDelete, onUpdate }) {
  const [editing, setEditing] = useState(false)
  const [draftText, setDraftText] = useState(task.text)

  const startEditing = () => {
    setDraftText(task.text)
    setEditing(true)
  }

  const commit = () => {
    onUpdate({ text: draftText.trim() || task.text })
    setEditing(false)
  }

  return (
    <div
      draggable
      onDragStart={(e) =>
        e.dataTransfer.setData('application/x-tiimo-task', String(task.id))
      }
      className={`group flex items-start gap-3 rounded-card border border-gray-100 px-2.5 py-2 transition-opacity duration-200 cursor-grab ${
        task.done ? 'opacity-50' : 'opacity-100'
      }`}
    >
      {/* Checkbox circle */}
      <button
        onClick={onToggle}
        aria-label="Toggle task"
        className={`flex items-center justify-center w-5 h-5 rounded-full border-2 flex-shrink-0 mt-0.5 transition-colors ${
          task.done ? 'bg-accent border-accent' : 'border-gray-200'
        }`}
      >
        {task.done && <div className="w-2 h-2 rounded-full bg-white" />}
      </button>

      {/* Task name: click to edit inline, wraps fully */}
      <div className="flex-1 min-w-0">
        {editing ? (
          <input
            type="text"
            autoFocus
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
            onBlur={commit}
            className="w-full text-sm font-normal text-gray-800 bg-transparent outline-none border-b border-transparent focus:border-accent"
          />
        ) : (
          <p
            onClick={startEditing}
            className={`text-sm font-normal text-gray-800 cursor-pointer whitespace-normal break-words ${
              task.done ? 'line-through text-gray-400' : ''
            }`}
          >
            {task.text}
          </p>
        )}
      </div>

      {/* Delete (visible on hover) */}
      <button
        onClick={onDelete}
        aria-label="Delete task"
        className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 mt-0.5"
      >
        <Trash2 size={14} {...ICON_PROPS} />
      </button>
    </div>
  )
}

// ----- Inline form for adding a task to a group -----
function AddTaskForm({ onAdd, onCancel }) {
  const [text, setText] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0].id)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    onAdd({ text: text.trim(), category })
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-2 bg-bg rounded-card p-2.5 mt-1"
    >
      <div className="flex items-center gap-2">
        <input
          type="text"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Task name"
          className="flex-1 bg-white rounded-card px-3 py-2 text-sm outline-none focus:shadow-[0_0_0_3px_rgba(124,92,191,0.2)] transition-shadow"
        />
        <button type="button" onClick={onCancel} aria-label="Cancel">
          <X size={16} {...ICON_PROPS} />
        </button>
      </div>

      {/* Category */}
      <div className="flex gap-1.5 flex-wrap">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`text-xs font-medium px-2.5 py-1 rounded-card transition-colors ${
              category === cat.id
                ? 'bg-accent text-white'
                : 'bg-white text-gray-500'
            }`}
          >
            {cat.emoji} {cat.label}
          </button>
        ))}
      </div>

      <button
        type="submit"
        className="bg-accent text-white text-sm font-bold rounded-card py-2 mt-1 hover:opacity-90 transition-opacity"
      >
        Add
      </button>
    </form>
  )
}

export default App
