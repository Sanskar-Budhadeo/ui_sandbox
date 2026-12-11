
import * as React from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { DateRange } from "react-day-picker";
import { motion, type Variants } from "framer-motion";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface DateRangePickerProps {
  date: DateRange | undefined;
  setDate: (date: DateRange | undefined) => void;
  className?: string;
  buttonClassName?: string;
}

export function DateRangePicker({
  date,
  setDate,
  className,
  buttonClassName,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false);

  // Animation variants
  const buttonVariants: Variants = {
    hover: { scale: 1.02, transition: { duration: 0.2 } },
    tap: { scale: 0.98, transition: { duration: 0.1 } }
  };
  
  const calendarVariants: Variants = {
    hidden: { opacity: 0, y: -5 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { 
        type: "spring", 
        stiffness: 300, 
        damping: 24 
      } 
    },
    exit: { 
      opacity: 0, 
      y: -5, 
      transition: { 
        duration: 0.2 
      } 
    }
  };

  return (
    <div className={cn("grid gap-2", className)}>
      <Popover modal={false} open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id="date"
            variant={"outline"}
            type="button"
            className={cn(
              "w-full justify-start text-left font-normal bg-white/80 backdrop-blur-sm shadow-sm border border-gray-200 hover:bg-white transition-colors hover:shadow",
              !date && "text-gray-500",
              buttonClassName
            )}
          >
              <CalendarIcon className="mr-2 h-4 w-4 text-gray-500" />
              {date?.from ? (
                date.to ? (
                  <span className="text-sm">
                    <span className="font-medium">{format(date.from, "LLL dd")}</span>
                    {" - "}
                    <span className="font-medium">{format(date.to, "LLL dd, y")}</span>
                  </span>
                ) : (
                  <span className="text-sm">
                    <span className="font-medium">{format(date.from, "LLL dd, y")}</span>
                  </span>
                )
              ) : (
                <span className="text-sm text-gray-500">Select date range</span>
              )}
            </Button>
        </PopoverTrigger>
        <PopoverContent 
          className="w-auto p-0 bg-white/90 backdrop-blur-sm shadow-lg rounded-lg border border-gray-200 z-popup pointer-events-auto" 
          align="start"
          sideOffset={4}
          onClick={(e) => e.stopPropagation()}
        >
          <motion.div
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={calendarVariants}
          >
            <Calendar
              initialFocus
              mode="range"
              defaultMonth={date?.from}
              selected={date}
              onSelect={setDate}
              numberOfMonths={2}
              className="pointer-events-auto rounded-md"
            />
            <div className="flex items-center justify-between p-3 border-t border-gray-100">
              <motion.div variants={buttonVariants} whileHover="hover" whileTap="tap">
                <Button 
                  variant="ghost" 
                  size="sm"
                  type="button"
                  onClick={() => setDate(undefined)}
                  className="text-xs text-gray-600 hover:text-gray-900"
                >
                  Clear
                </Button>
              </motion.div>
              <motion.div variants={buttonVariants} whileHover="hover" whileTap="tap">
                <Button 
                  size="sm"
                  type="button"
                  onClick={() => setOpen(false)} // Close the popover
                  className="text-xs bg-gradient-to-r from-medicine-primary to-medicine-primary/80 hover:from-medicine-primary/90 hover:to-medicine-primary/70 text-white"
                >
                  Apply
                </Button>
              </motion.div>
            </div>
          </motion.div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
